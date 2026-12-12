import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  Flame,
  Home,
  KeyRound,
  Map,
  MoveHorizontal,
  QrCode,
  RotateCcw,
  ShieldAlert,
  Swords,
  Trophy,
  UserCog,
  X,
} from 'lucide-react';
import {
  CHALLENGE_PEDESTAL_IMG,
  TORO_JIUJITSU_AVATAR,
  TORO_MANCUERNAS_AVATAR,
  TORO_PREMIUM_AVATAR,
} from '../data/seedData';
import ReadingMorphCard, { type ReadingScene } from './ui/reading-morph-card';
import { MemberCorbelStatsPanel } from './MemberCorbelStatsPanel';
import { countRoutineVideos } from '../data/exerciseVideos';
import { RoutineVideoSymbol } from './ExerciseVideoModal';
import type {
  CoachRoutine,
  CompletedWorkout,
  ConstancyPeriod,
  GymClassSession,
  GymLocker,
  MainTab,
  MemberProfile,
  PeerWorkoutChallenge,
} from '../types/gym';
import {
  getMembershipExpirationAlert,
  resolveEffectiveFeeStatus,
} from '../utils/gymLogic';
import { getLockerZone } from '../utils/lockerLogic';
import {
  buildWeeklyRingSchedule,
  computeConstancyPeriodStats,
  getDisplayAlias,
} from '../utils/memberExperience';

interface HomeViewProps {
  profile: MemberProfile;
  completedWorkouts: CompletedWorkout[];
  activeExercisesCount?: number;
  latestCoachRoutine: CoachRoutine | undefined;
  onStartCoachRoutine: (routine: CoachRoutine) => void;
  onRepeatCompletedWorkout?: (workout: CompletedWorkout) => void;
  requestedRingDateIso?: string | null;
  onConsumeRequestedRingDateIso?: () => void;
  bookedClasses: GymClassSession[];
  todayPeerChallenges: PeerWorkoutChallenge[];
  onNavigate: (tab: MainTab) => void;
  onOpenAccessPass: () => void;
  onOpenProfileModal: () => void;
  rentedLockers?: GymLocker[];
}

const PERIOD_OPTIONS: { id: ConstancyPeriod; label: string }[] = [
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'anual', label: 'Anual' },
];

const GYM_MAP_3D_IMG = '/src/assets/images/fitnessdreams_sala_3d_render_1795622225345.jpg';

export const HomeView: React.FC<HomeViewProps> = ({
  profile,
  completedWorkouts,
  activeExercisesCount = 0,
  latestCoachRoutine,
  onStartCoachRoutine,
  onRepeatCompletedWorkout,
  requestedRingDateIso,
  onConsumeRequestedRingDateIso,
  bookedClasses,
  todayPeerChallenges,
  onNavigate,
  onOpenAccessPass,
  onOpenProfileModal,
  rentedLockers = [],
}) => {
  const [period, setPeriod] = useState<ConstancyPeriod>('semanal');
  const [selectedDayIso, setSelectedDayIso] = useState<string | null>(null);
  const [activeHubIndex, setActiveHubIndex] = useState(0);
  const ringSectionRef = useRef<HTMLDivElement | null>(null);

  const weekDays = useMemo(
    () => buildWeeklyRingSchedule(completedWorkouts, profile.weeklyDaysDone),
    [completedWorkouts, profile.weeklyDaysDone]
  );

  const todaySlot = useMemo(() => weekDays.find((d) => d.isToday), [weekDays]);
  const completedThisWeekCount = useMemo(
    () => weekDays.filter((d) => d.done).length,
    [weekDays]
  );

  const effectiveProfileForRing = useMemo(
    () => ({
      ...profile,
      weeklyCompletedSessions: Math.max(profile.weeklyCompletedSessions, completedThisWeekCount),
    }),
    [profile, completedThisWeekCount]
  );

  const constancy = computeConstancyPeriodStats(effectiveProfileForRing, period);
  const displayAlias = getDisplayAlias(profile.alias, profile.name);
  const isQrBlocked = Boolean(profile.qrBlocked);
  const isOverdue =
    resolveEffectiveFeeStatus(profile.feeStatus, profile.paidUntilDateIso) === 'pendiente';
  const isAccessBlocked = isQrBlocked || isOverdue;
  const expirationAlert = useMemo(
    () => getMembershipExpirationAlert(profile.feeStatus, profile.paidUntilDateIso),
    [profile.feeStatus, profile.paidUntilDateIso]
  );
  const isExpiringSoon = !isQrBlocked && expirationAlert.kind === 'expiring-soon';

  useEffect(() => {
    if (!requestedRingDateIso) return;
    setPeriod('semanal');
    setSelectedDayIso(requestedRingDateIso);
    onConsumeRequestedRingDateIso?.();
  }, [requestedRingDateIso, onConsumeRequestedRingDateIso]);

  const selectedDay = useMemo(
    () => (selectedDayIso ? weekDays.find((d) => d.dateIso === selectedDayIso) ?? null : null),
    [selectedDayIso, weekDays]
  );

  const todayWorkouts = todaySlot?.workouts ?? [];
  const finishedTodayAndCleared = todayWorkouts.length > 0 && activeExercisesCount === 0;

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const ringOffset = ringCircumference * (1 - constancy.pct / 100);

  const handleInspectTodayInRing = () => {
    if (!todaySlot) return;
    setPeriod('semanal');
    setSelectedDayIso(todaySlot.dateIso);
    ringSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const memberHubItems = useMemo(
    () => [
      {
        tab: 'inicio' as MainTab,
        label: 'Inicio',
        shortNote: `${constancy.pct}% constancia · ${profile.streakDays} días`,
        actionText: isQrBlocked ? 'Estado QR' : 'Pase QR',
        icon: Home,
        thumb: TORO_PREMIUM_AVATAR,
        thumbPos: 'object-[50%_18%]',
        scene: {
          id: 'inicio',
          src: TORO_PREMIUM_AVATAR,
          alt: 'Toro FitnessDreams Campeón · Inicio del Socio',
          caption: 'INICIO',
          objectPosition: '50% 18%',
          title: 'Inicio',
          author: `Hola, @${displayAlias} · ${profile.tier}`,
          synopsis: `Tu centro de mando diario en FitnessDreams Benidorm: pase QR de acceso, aro de constancia (${constancy.pct}%), racha de ${profile.streakDays} días y rutina del día.`,
          resumeLabel: isQrBlocked ? 'Ver bloqueo QR' : 'Abrir Pase QR',
          stats: [
            { value: `${constancy.pct}%`, label: 'Constancia' },
            { value: `${profile.streakDays}d`, label: 'Racha' },
            { value: `${profile.loyaltyPoints}`, label: 'Puntos' },
            { value: profile.founderNumber, label: 'Socio', restOnly: true },
          ],
        } as ReadingScene,
      },
      {
        tab: 'entreno' as MainTab,
        label: 'Entreno',
        shortNote:
          activeExercisesCount > 0
            ? `${activeExercisesCount} ejercicios en curso`
            : `${completedWorkouts.length} sesiones · Telju`,
        actionText: 'Entrar',
        icon: Dumbbell,
        thumb: TORO_MANCUERNAS_AVATAR,
        thumbPos: 'object-[50%_18%]',
        scene: {
          id: 'entreno',
          src: TORO_MANCUERNAS_AVATAR,
          alt: 'Toro FitnessDreams con mancuernas · Zona de Entreno',
          caption: 'ENTRENO',
          objectPosition: '50% 18%',
          title: 'Entreno',
          author: latestCoachRoutine
            ? `Coach ${latestCoachRoutine.coachName} · Rutinas Telju`
            : 'Rutinas, máquinas Telju y tu Coach',
          synopsis:
            activeExercisesCount > 0
              ? `Tienes ${activeExercisesCount} ejercicios activos hoy. Registra pesos, series y descansos en tiempo real desde la sala.`
              : 'Registra pesos en máquinas Telju, carga la rutina de tu Coach y consulta tu progreso y récords personales.',
          resumeLabel: 'Ir a Entreno',
          stats: [
            { value: `${completedWorkouts.length}`, label: 'Sesiones' },
            {
              value:
                activeExercisesCount > 0
                  ? `${activeExercisesCount}`
                  : `${latestCoachRoutine?.exercises.length ?? 6}`,
              label: activeExercisesCount > 0 ? 'En curso' : 'Ejercicios',
            },
            { value: 'Telju', label: 'Catálogo' },
            { value: 'LIVE', label: 'Tracker', restOnly: true },
          ],
        } as ReadingScene,
      },
      {
        tab: 'clases' as MainTab,
        label: 'Clases',
        shortNote:
          bookedClasses.length > 0
            ? `${bookedClasses.length} ${bookedClasses.length === 1 ? 'reservada' : 'reservadas'} esta semana`
            : 'Jiu-Jitsu · Boxeo · Jumping',
        actionText: 'Entrar',
        icon: CalendarCheck,
        thumb: TORO_JIUJITSU_AVATAR,
        thumbPos: 'object-[50%_18%]',
        scene: {
          id: 'clases',
          src: TORO_JIUJITSU_AVATAR,
          alt: 'Toro FitnessDreams Jiu-Jitsu · Clases Dirigidas',
          caption: 'CLASES',
          objectPosition: '50% 18%',
          title: 'Clases',
          author: 'Jiu-Jitsu · Boxeo · Jumping Fitness',
          synopsis:
            bookedClasses.length > 0
              ? `Tienes ${bookedClasses.length} ${bookedClasses.length === 1 ? 'clase reservada' : 'clases reservadas'}. Gestiona tu plaza o explora nuevos horarios de la semana.`
              : 'Reserva plaza en Jiu-Jitsu con Pepe Sensei, Boxeo técnico y Jumping Fitness en un toque desde tu móvil.',
          resumeLabel: 'Ir a Clases',
          stats: [
            { value: `${bookedClasses.length}`, label: 'Reservadas' },
            { value: '3', label: 'Disciplinas' },
            { value: 'En vivo', label: 'Plazas' },
            { value: 'Tatami', label: 'Sala Multi', restOnly: true },
          ],
        } as ReadingScene,
      },
      {
        tab: 'mapa' as MainTab,
        label: 'Mapa',
        shortNote: 'Plano 3D interactivo · 9 zonas',
        actionText: 'Entrar',
        icon: Map,
        thumb: GYM_MAP_3D_IMG,
        thumbPos: 'object-center',
        scene: {
          id: 'mapa',
          src: GYM_MAP_3D_IMG,
          alt: 'Mapa 3D interactivo de las 9 zonas de FitnessDreams',
          caption: 'MAPA 3D',
          objectPosition: '50% 50%',
          title: 'Mapa',
          author: 'Plano 3D interactivo · 9 Zonas del Club',
          synopsis:
            'Recorre FitnessDreams en 3D: Cardio, Fuerza Telju, Peso Libre, Funcional, Multifunción, Fit Café, Peke Gym y vestuarios.',
          resumeLabel: 'Ir a Mapa',
          stats: [
            { value: '9', label: 'Zonas 3D' },
            { value: 'Telju', label: 'Máquinas' },
            { value: 'Tour', label: 'Vídeo Club' },
            { value: 'Benidorm', label: 'Sala', restOnly: true },
          ],
        } as ReadingScene,
      },
      {
        tab: 'club' as MainTab,
        label: 'Club',
        shortNote:
          todayPeerChallenges.length > 0
            ? `${todayPeerChallenges.length} retos hoy · Reto 70 kg`
            : 'Reto 70 kg · Gym Bro · Fit Café',
        actionText: 'Entrar',
        icon: Trophy,
        thumb: CHALLENGE_PEDESTAL_IMG,
        thumbPos: 'object-center',
        scene: {
          id: 'club',
          src: CHALLENGE_PEDESTAL_IMG,
          alt: 'Mancuerna de 70 kg en el pedestal · Zona Club y Retos',
          caption: 'CLUB',
          objectPosition: '50% 50%',
          title: 'Club',
          author: 'Reto 70 kg · Gym Bro · Fit Café',
          synopsis:
            todayPeerChallenges.length > 0
              ? `Tienes ${todayPeerChallenges.length} ${todayPeerChallenges.length === 1 ? 'reto Gym Bro activo' : 'retos Gym Bro activos'} hoy. Compite por la mancuerna de 70 kg del pedestal y canjea puntos.`
              : 'Compite en el Reto oficial de la mancuerna de 70 kg del pedestal, lanza duelos Gym Bro y pide en Fit Café.',
          resumeLabel: 'Ir a Club',
          stats: [
            { value: '70 kg', label: 'Reto Rey' },
            { value: `${todayPeerChallenges.length}`, label: 'Retos hoy' },
            { value: `${profile.loyaltyPoints}`, label: 'Puntos' },
            { value: 'Fit Café', label: 'Carta', restOnly: true },
          ],
        } as ReadingScene,
      },
    ],
    [
      activeExercisesCount,
      bookedClasses.length,
      completedWorkouts.length,
      constancy.pct,
      displayAlias,
      isQrBlocked,
      latestCoachRoutine,
      profile.founderNumber,
      profile.loyaltyPoints,
      profile.streakDays,
      profile.tier,
      todayPeerChallenges.length,
    ]
  );

  const memberHubScenes = useMemo(
    () => memberHubItems.map((item) => item.scene),
    [memberHubItems]
  );

  const handleHubDestination = (tab: MainTab) => {
    if (tab === 'inicio') {
      onOpenAccessPass();
      return;
    }
    onNavigate(tab);
  };

  const handleMorphResume = (_scene?: ReadingScene, idx?: number) => {
    const resolvedIdx = typeof idx === 'number' ? idx : activeHubIndex;
    const target = memberHubItems[resolvedIdx] ?? memberHubItems[0];
    if (target) {
      handleHubDestination(target.tab);
    }
  };

  return (
    <div className="space-y-6">
      {/* 1. Compact Greeting & Profile Access Bar */}
      <section className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#33C1FF]">
            App Socio · FitnessDreams Benidorm
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-tight truncate">
            Hola, @{displayAlias}
          </h1>
        </div>

        <button
          type="button"
          onClick={onOpenProfileModal}
          aria-label="Abrir Mi Perfil, pagos y puntos"
          className="min-h-[48px] shrink-0 flex items-center gap-2.5 sm:gap-3 rounded-2xl bg-[#0D121B] hover:bg-[#131B28] border border-white/12 hover:border-[#00A8FF]/50 px-3 sm:px-3.5 py-2 transition-colors cursor-pointer whitespace-nowrap"
        >
          <img
            src={profile.avatarUrl}
            alt={`Foto de ${displayAlias}`}
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-full object-cover border border-[#00A8FF] shrink-0"
          />
          <div className="text-left">
            <p className="text-xs font-bold text-white leading-tight whitespace-nowrap">Mi Perfil</p>
            <p className="text-[11px] font-mono text-[#33C1FF] flex items-center gap-1 mt-0.5 whitespace-nowrap">
              <Award className="w-3 h-3 shrink-0" />
              {profile.loyaltyPoints} pts
            </p>
          </div>
          <UserCog className="w-4 h-4 text-slate-400 ml-0.5 shrink-0" />
        </button>
      </section>

      {/* 1.5 Interactive Toro Morph Hub (Scroll left/right to switch Inicio, Entreno, Clases, Mapa & Club) */}
      <section
        aria-label="Explorador interactivo de secciones"
        className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch"
      >
        {/* Morph Card with Horizontal Swipe / Scroll */}
        <div className="lg:col-span-7 flex flex-col gap-3 min-w-0">
          <ReadingMorphCard
            scenes={memberHubScenes}
            activeIndex={activeHubIndex}
            onSceneChange={(_scene, idx) => setActiveHubIndex(idx)}
            onResume={handleMorphResume}
            alwaysShowNav
            enableHorizontalGestures
            width="100%"
            height="min(470px, 66svh)"
            fontHref={null}
          />

          <div className="flex items-center justify-between gap-2 px-1 text-[11px] text-slate-400">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <MoveHorizontal className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
              <span className="truncate">
                Desliza izquierda/derecha o usa el scroll horizontal para cambiar de menú
              </span>
            </span>
            <span className="font-mono text-[11px] font-bold text-[#33C1FF] shrink-0">
              {String(activeHubIndex + 1).padStart(2, '0')} / 05
            </span>
          </div>

          {/* Mobile / Tablet Quick Section Selector synced with the Morph Card */}
          <div
            className="grid grid-cols-5 gap-1.5 lg:hidden"
            role="tablist"
            aria-label="Selector rápido de secciones"
          >
            {memberHubItems.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeHubIndex;
              return (
                <button
                  key={item.tab}
                  type="button"
                  role="tab"
                  aria-selected={isActive}
                  onClick={() => {
                    if (isActive && item.tab !== 'inicio') {
                      handleHubDestination(item.tab);
                    } else {
                      setActiveHubIndex(idx);
                    }
                  }}
                  className={`min-h-[50px] px-1 py-1.5 rounded-xl border flex flex-col items-center justify-center gap-1 transition-all cursor-pointer ${
                    isActive
                      ? 'bg-[#00A8FF]/18 border-[#00A8FF] text-white shadow-[0_0_16px_rgba(0,168,255,0.22)]'
                      : 'bg-[#0D121B] border-white/10 text-slate-400 hover:text-white hover:border-white/25'
                  }`}
                >
                  <Icon
                    className={`w-4 h-4 ${isActive ? 'text-[#33C1FF]' : 'text-slate-400'}`}
                  />
                  <span className="text-[11px] font-bold leading-none truncate max-w-full">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Desktop Synchronized 5-Section Menu Panel */}
        <div className="hidden lg:flex lg:col-span-5 flex-col justify-between rounded-2xl bg-[#0D121B] border border-white/10 p-4 sm:p-5 gap-3">
          <div className="space-y-1">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
              Menú interactivo · App Socio
            </p>
            <h2 className="text-xl font-bold text-white tracking-tight">
              Muévete por FitnessDreams
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">
              Pasa por cada sección o desliza la tarjeta del Toro para previsualizar y entrar al instante.
            </p>
          </div>

          <div className="space-y-2 flex-1 flex flex-col justify-center">
            {memberHubItems.map((item, idx) => {
              const Icon = item.icon;
              const isActive = idx === activeHubIndex;
              return (
                <div
                  key={item.tab}
                  onMouseEnter={() => setActiveHubIndex(idx)}
                  className={`rounded-xl border p-2 flex items-center gap-2.5 transition-all ${
                    isActive
                      ? 'bg-[#00A8FF]/12 border-[#00A8FF]/65 shadow-[0_0_24px_rgba(0,168,255,0.14)]'
                      : 'bg-[#06080D]/80 border-white/8 hover:border-white/20'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => setActiveHubIndex(idx)}
                    aria-pressed={isActive}
                    className="flex-1 min-w-0 flex items-center gap-3 text-left cursor-pointer"
                  >
                    <img
                      src={item.thumb}
                      alt={item.label}
                      className={`w-11 h-11 rounded-lg object-cover shrink-0 border ${item.thumbPos} ${
                        isActive ? 'border-[#33C1FF]' : 'border-white/12'
                      }`}
                    />
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5">
                        <Icon
                          className={`w-3.5 h-3.5 shrink-0 ${
                            isActive ? 'text-[#33C1FF]' : 'text-slate-400'
                          }`}
                        />
                        <span
                          className={`text-sm font-bold truncate ${
                            isActive ? 'text-white' : 'text-slate-200'
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {item.shortNote}
                      </p>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleHubDestination(item.tab)}
                    aria-label={
                      item.tab === 'inicio'
                        ? 'Abrir pase QR desde Inicio'
                        : `Entrar en ${item.label}`
                    }
                    className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1 shrink-0 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]'
                        : 'bg-[#131B28] hover:bg-[#1B2638] text-slate-200 border border-white/10'
                    }`}
                  >
                    <span>{item.actionText}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* 2. Primary Row: QR Gym Access (First!) + Aro de Constancia (Semanal / Mensual / Anual) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: Acceso al Gym con QR */}
        <div
          className={`lg:col-span-6 rounded-2xl border p-6 flex flex-col justify-between gap-5 ${
            isAccessBlocked
              ? 'bg-rose-950/30 border-rose-500/45'
              : isExpiringSoon
                ? 'bg-amber-950/20 border-amber-400/55'
                : 'bg-[#0D121B] border-[#00A8FF]/35'
          }`}
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <span className="text-xs font-bold text-[#33C1FF] uppercase tracking-wider">
                Acceso al Gym · {profile.tier}
              </span>
              <span
                className={`inline-flex items-center gap-1.5 text-xs font-bold ${
                  isAccessBlocked
                    ? 'text-rose-400'
                    : isExpiringSoon
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {isQrBlocked ? (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    QR Bloqueado · Admisión
                  </>
                ) : isOverdue ? (
                  <>
                    <ShieldAlert className="w-4 h-4" />
                    {expirationAlert.formattedDate
                      ? `Vencida (${expirationAlert.formattedDate})`
                      : 'Cuota pendiente'}
                  </>
                ) : isExpiringSoon ? (
                  <>
                    <AlertTriangle className="w-4 h-4" />
                    Caduca {expirationAlert.daysLeft === 1 ? 'mañana' : `en ${expirationAlert.daysLeft} días`}
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    {expirationAlert.formattedDate
                      ? `QR Verde · Hasta ${expirationAlert.formattedDate}`
                      : 'Al corriente'}
                  </>
                )}
              </span>
            </div>

            {isQrBlocked && (
              <div
                role="alert"
                className="rounded-xl bg-rose-500/15 border border-rose-500/55 px-3.5 py-2.5 flex items-start gap-2.5"
              >
                <ShieldAlert className="w-4 h-4 text-rose-300 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold text-rose-200">
                    Acceso QR bloqueado · Derecho de admisión
                  </p>
                  <p className="text-rose-100/90 mt-0.5">
                    {profile.qrBlockedReason?.trim()
                      ? `Motivo: ${profile.qrBlockedReason.trim()}. Acude a Dirección para resolverlo.`
                      : 'La dirección del centro ha bloqueado temporalmente tu acceso por incumplimiento de normas.'}
                  </p>
                </div>
              </div>
            )}

            {isExpiringSoon && (
              <div
                role="alert"
                className="rounded-xl bg-amber-500/15 border border-amber-400/50 px-3.5 py-2.5 flex items-start gap-2.5"
              >
                <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                <div className="text-xs leading-relaxed">
                  <p className="font-bold text-amber-200">{expirationAlert.title}</p>
                  <p className="text-amber-100/90 mt-0.5">{expirationAlert.message}</p>
                </div>
              </div>
            )}

            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
                {isQrBlocked
                  ? 'Acceso QR bloqueado por Dirección'
                  : profile.checkedInToday
                    ? `Entrada registrada hoy (${profile.lastCheckInTime ?? 'ok'})`
                    : 'Pasa tu QR en el torno'}
              </h2>
              <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                {isQrBlocked
                  ? 'Tu pase QR permanece bloqueado en rojo hasta que Dirección reactive tu acceso.'
                  : 'Al entrar con tu QR tu sesión se suma directamente a tu Aro de Constancia. También puedes enseñarlo en tienda y Fit Café para acumular puntos.'}
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3 pt-3 border-t border-white/10">
            <button
              type="button"
              onClick={onOpenAccessPass}
              className={`min-h-[48px] flex-1 px-5 py-3 rounded-xl font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer ${
                isAccessBlocked
                  ? 'bg-rose-600 hover:bg-rose-500 text-white'
                  : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]'
              }`}
            >
              <QrCode className="w-5 h-5" />
              {isQrBlocked
                ? 'Ver estado de bloqueo QR'
                : profile.checkedInToday
                  ? 'Mostrar mi QR'
                  : 'Abrir QR de Acceso'}
            </button>
            <div className="px-3.5 py-2 rounded-xl bg-[#06080D] border border-white/8 text-center sm:text-left">
              <p className="text-[10px] text-slate-400 uppercase tracking-wider">Código Socio</p>
              <p className="text-sm font-mono font-bold text-white">{profile.founderNumber}</p>
            </div>
            {rentedLockers.length > 0 && (
              <div
                className={`px-3.5 py-2 rounded-xl border-2 text-center sm:text-left ${
                  getLockerZone(rentedLockers[0].lockerNumber) === 'chicos'
                    ? 'bg-[#041824] border-[#00E5FF] shadow-[0_0_10px_rgba(0,229,255,0.4)]'
                    : 'bg-[#240417] border-[#FF2E93] shadow-[0_0_10px_rgba(255,46,147,0.4)]'
                }`}
              >
                <p
                  className={`text-[10px] uppercase tracking-wider font-bold flex items-center justify-center sm:justify-start gap-1 ${
                    getLockerZone(rentedLockers[0].lockerNumber) === 'chicos'
                      ? 'text-[#7CF5FF]'
                      : 'text-[#FF85C2]'
                  }`}
                >
                  <KeyRound className="w-3 h-3" />
                  Mi Taquilla
                </p>
                <p className="text-sm font-mono font-black text-white">
                  #{String(rentedLockers[0].lockerNumber).padStart(2, '0')}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Right: Aro de Constancia (Semanal / Mensual / Anual) */}
        <div
          ref={ringSectionRef}
          className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-6 flex flex-col justify-between gap-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-white">
                {constancy.label}
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {constancy.completed} de {constancy.goal} {constancy.unitLabel}
              </p>
            </div>

            <div
              className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#06080D] border border-white/10"
              role="tablist"
              aria-label="Periodo del Aro de Constancia"
            >
              {PERIOD_OPTIONS.map((opt) => {
                const active = period === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setPeriod(opt.id)}
                    className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                      active
                        ? 'bg-[#00A8FF] text-[#04070D]'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center gap-5 sm:gap-6">
            <div className="relative w-32 h-32 shrink-0 flex items-center justify-center">
              <svg className="w-32 h-32 -rotate-90" viewBox="0 0 132 132" aria-hidden="true">
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  fill="none"
                  stroke="#1A2233"
                  strokeWidth="10"
                />
                <circle
                  cx="66"
                  cy="66"
                  r={ringRadius}
                  fill="none"
                  stroke="#00A8FF"
                  strokeWidth="10"
                  strokeLinecap="round"
                  strokeDasharray={ringCircumference}
                  strokeDashoffset={ringOffset}
                  className="transition-all duration-500"
                />
              </svg>
              <div className="absolute inset-0 flex flex-col items-center justify-center">
                <span className="text-3xl font-bold font-mono tabular-nums text-white">
                  {constancy.pct}%
                </span>
                <span className="text-[11px] text-slate-400">Constancia</span>
              </div>
            </div>

            <div className="w-full flex-1 space-y-3 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-slate-400">Racha activa</span>
                <span className="inline-flex items-center gap-1 text-sm font-mono tabular-nums font-bold text-[#33C1FF]">
                  <Flame className="w-4 h-4" />
                  {profile.streakDays} días
                </span>
              </div>

              {period === 'semanal' ? (
                <div className="space-y-2">
                  <div className="grid grid-cols-7 gap-1.5">
                    {weekDays.map((day) => {
                      const isSelected = selectedDayIso === day.dateIso;
                      return (
                        <button
                          key={day.dateIso}
                          type="button"
                          onClick={() =>
                            setSelectedDayIso((prev) =>
                              prev === day.dateIso ? null : day.dateIso
                            )
                          }
                          aria-pressed={isSelected}
                          aria-label={`${day.fullLabel} ${day.shortDateLabel}: ${
                            day.workouts.length > 0
                              ? `${day.workouts.length} rutina completada`
                              : day.done
                              ? 'completado'
                              : 'sin entrenamiento'
                          }`}
                          className={`group flex flex-col items-center gap-1 py-1.5 rounded-xl border transition-all cursor-pointer ${
                            isSelected
                              ? 'bg-[#00A8FF]/18 border-[#00A8FF] ring-1 ring-[#00A8FF]/40'
                              : day.isToday
                              ? 'bg-[#131B28]/80 border-[#00A8FF]/40 hover:border-[#00A8FF]'
                              : 'bg-transparent border-transparent hover:bg-white/5 hover:border-white/10'
                          }`}
                        >
                          <span
                            className={`text-[10px] font-bold ${
                              isSelected || day.isToday ? 'text-[#33C1FF]' : 'text-slate-400'
                            }`}
                          >
                            {day.shortLabel}
                          </span>
                          <span
                            className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-mono transition-transform group-hover:scale-105 ${
                              day.done
                                ? 'bg-[#00A8FF] text-[#04070D] font-bold shadow-[0_0_12px_rgba(0,168,255,0.35)]'
                                : day.isToday
                                ? 'bg-[#131B28] text-white border border-[#00A8FF]/60 font-semibold'
                                : 'bg-[#131B28] text-slate-400 border border-white/10'
                            }`}
                          >
                            {day.done ? <Check className="w-4 h-4 stroke-[2.75]" /> : day.dayNumber}
                          </span>
                          <span
                            className={`text-[9px] font-mono tabular-nums ${
                              day.isToday ? 'text-[#33C1FF] font-bold' : 'text-slate-500'
                            }`}
                          >
                            {day.isToday ? 'Hoy' : day.dayNumber}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  <p className="text-[11px] text-slate-400">
                    Pulsa cualquier día del aro para ver la rutina que has entrenado.
                  </p>
                </div>
              ) : (
                <div className="rounded-xl bg-[#06080D] border border-white/8 p-3 space-y-1">
                  <p className="text-xs text-slate-300">
                    Llevas{' '}
                    <strong className="font-mono text-white">{constancy.completed}</strong>{' '}
                    {constancy.unitLabel}.
                  </p>
                  <p className="text-[11px] text-slate-400">
                    {constancy.remaining > 0
                      ? `Te faltan ${constancy.remaining} para cerrar tu objetivo ${period}.`
                      : `¡Objetivo ${period} completado!`}
                  </p>
                </div>
              )}
            </div>
          </div>

          {/* Interactive Daily Routine Detail Panel inside Aro Semanal */}
          {period === 'semanal' && selectedDay && (
            <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/35 p-4 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/8">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
                    {selectedDay.fullLabel} {selectedDay.shortDateLabel}
                    {selectedDay.isToday ? ' · Hoy' : ''}
                  </p>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {selectedDay.workouts.length > 0
                      ? `${selectedDay.workouts.length} ${
                          selectedDay.workouts.length === 1
                            ? 'rutina guardada'
                            : 'rutinas guardadas'
                        }`
                      : selectedDay.done
                      ? 'Asistencia registrada en el club'
                      : 'Día sin rutina registrada'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedDayIso(null)}
                  aria-label="Cerrar detalle del día"
                  className="min-h-[34px] min-w-[34px] rounded-lg bg-white/5 hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {selectedDay.workouts.length > 0 ? (
                <div className="space-y-3 max-h-[340px] overflow-y-auto pr-1">
                  {selectedDay.workouts.map((workout) => (
                    <div
                      key={workout.id}
                      className="rounded-xl bg-[#0D121B] border border-white/10 p-3.5 space-y-3"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="text-sm font-bold text-white leading-snug">
                            {workout.title}
                          </h3>
                          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px] text-slate-400 mt-1 font-mono tabular-nums">
                            {workout.timeLabel && <span>{workout.timeLabel} h</span>}
                            <span>{workout.durationMin} min</span>
                            <span>·</span>
                            <span>{workout.totalSets} series</span>
                            {workout.totalVolumeKg > 0 && (
                              <>
                                <span>·</span>
                                <span className="text-[#33C1FF] font-semibold">
                                  {workout.totalVolumeKg.toLocaleString('es-ES')} kg
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        {workout.exercises &&
                          workout.exercises.length > 0 &&
                          onRepeatCompletedWorkout && (
                            <button
                              type="button"
                              onClick={() => onRepeatCompletedWorkout(workout)}
                              className="min-h-[34px] px-2.5 rounded-lg bg-[#00A8FF]/15 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] border border-[#00A8FF]/35 text-[11px] font-bold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Repetir
                            </button>
                          )}
                      </div>

                      {workout.muscleGroups && workout.muscleGroups.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {workout.muscleGroups.map((mg) => (
                            <span
                              key={mg}
                              className="text-[10px] font-mono font-semibold text-[#33C1FF] bg-[#00A8FF]/10 border border-[#00A8FF]/25 px-2 py-0.5 rounded-md"
                            >
                              {mg}
                            </span>
                          ))}
                        </div>
                      )}

                      {workout.exercises && workout.exercises.length > 0 ? (
                        <ul className="space-y-1.5 border-t border-white/8 pt-2.5">
                          {workout.exercises.map((ex, idx) => (
                            <li
                              key={`${workout.id}-${ex.machineCode}-${idx}`}
                              className="text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-1 py-1 border-b border-white/[0.04] last:border-b-0"
                            >
                              <div className="min-w-0">
                                <span className="font-semibold text-white">{ex.machineName}</span>
                                <span className="text-[11px] text-slate-500 ml-1.5">
                                  {ex.muscleGroup}
                                </span>
                              </div>
                              <span className="text-[11px] font-mono tabular-nums text-slate-300 shrink-0">
                                {ex.trackingMode === 'cardio'
                                  ? `${ex.sets.reduce((sum, s) => sum + s.reps, 0)} min${
                                      ex.bestWeightKg > 0 ? ` · Niv. ${ex.bestWeightKg}` : ''
                                    }`
                                  : ex.sets
                                      .slice(0, 5)
                                      .map((s) => `${s.weightKg}kg×${s.reps}`)
                                      .join(' · ')}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : workout.exerciseSummaries && workout.exerciseSummaries.length > 0 ? (
                        <ul className="space-y-1 border-t border-white/8 pt-2.5">
                          {workout.exerciseSummaries.map((line, idx) => (
                            <li
                              key={`${workout.id}-sum-${idx}`}
                              className="text-xs text-slate-300 flex items-start gap-2"
                            >
                              <span className="text-[#00A8FF] font-bold">•</span>
                              <span>{line}</span>
                            </li>
                          ))}
                        </ul>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : selectedDay.done ? (
                <p className="text-xs text-slate-300 leading-relaxed">
                  Tienes asistencia registrada este día. Cuando termines tus ejercicios en{' '}
                  <strong className="text-white">Entreno</strong> y pulses{' '}
                  <strong className="text-[#33C1FF]">Rutina terminada</strong>, aquí verás cada
                  ejercicio, series y pesos realizados.
                </p>
              ) : (
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <p className="text-xs text-slate-400">
                    Sin entrenamiento registrado el {selectedDay.fullLabel}{' '}
                    {selectedDay.shortDateLabel}.
                  </p>
                  {selectedDay.isToday && (
                    <button
                      type="button"
                      onClick={() => onNavigate('entreno')}
                      className="min-h-[38px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Dumbbell className="w-3.5 h-3.5" />
                      Empezar entreno
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* 2B. Panel Interactivo de Estadísticas y Rendimiento del Socio (Estilo Corbel Corporativo) */}
      <MemberCorbelStatsPanel
        profile={profile}
        completedWorkouts={completedWorkouts}
        bookedClasses={bookedClasses}
        todayPeerChallenges={todayPeerChallenges}
        activeExercisesCount={activeExercisesCount}
        period={period}
        onPeriodChange={setPeriod}
        onNavigate={onNavigate}
      />

      {/* 3. Rutina de Hoy (se oculta al terminar y pasa al Aro Semanal) */}
      <section
        className={`rounded-2xl border p-5 sm:p-6 space-y-4 ${
          finishedTodayAndCleared
            ? 'bg-emerald-950/20 border-emerald-500/35'
            : 'bg-[#0D121B] border-white/10'
        }`}
      >
        {finishedTodayAndCleared ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              <div className="w-14 h-16 rounded-xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-7 h-7 text-emerald-400" />
              </div>
              <div className="min-w-0">
                <p className="text-xs font-bold text-emerald-400">
                  Entrenamiento de hoy terminado · Guardado en tu Aro Semanal
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-white truncate mt-0.5">
                  {todayWorkouts[0].title}
                  {todayWorkouts.length > 1 ? ` (+${todayWorkouts.length - 1})` : ''}
                </h2>
                <p className="text-xs text-slate-300 mt-0.5 font-mono tabular-nums">
                  {todayWorkouts[0].totalSets} series ·{' '}
                  {todayWorkouts[0].totalVolumeKg.toLocaleString('es-ES')} kg ·{' '}
                  {todayWorkouts[0].durationMin} min · Pulsa el día de hoy en el aro para verla
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              <button
                type="button"
                onClick={handleInspectTodayInRing}
                className="min-h-[46px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                <CalendarCheck className="w-4 h-4" />
                Ver rutina hecha hoy
              </button>
              <button
                type="button"
                onClick={() => onNavigate('entreno')}
                className="min-h-[46px] px-4 rounded-xl bg-[#131B28] hover:border-[#00A8FF] border border-white/15 text-white font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
              >
                Hacer otro entreno
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-4 min-w-0">
              {latestCoachRoutine ? (
                <img
                  src={latestCoachRoutine.coachAvatar}
                  alt={`Coach ${latestCoachRoutine.coachName}`}
                  referrerPolicy="no-referrer"
                  className="w-14 h-16 rounded-xl object-cover object-top border border-[#00A8FF]/50 shrink-0"
                />
              ) : (
                <div className="w-14 h-16 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 flex items-center justify-center shrink-0">
                  <Dumbbell className="w-6 h-6 text-[#33C1FF]" />
                </div>
              )}

              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#33C1FF]">
                  {latestCoachRoutine
                    ? `Rutina de Coach ${latestCoachRoutine.coachName} · ${latestCoachRoutine.sentAt}`
                    : 'Tu entrenamiento de hoy'}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-white truncate mt-0.5">
                  {latestCoachRoutine ? latestCoachRoutine.title : 'Entrena por tu cuenta o con Coach'}
                </h2>
                {latestCoachRoutine && (
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400 mt-0.5">
                    <span>
                      {latestCoachRoutine.exercises.length} ejercicios · {latestCoachRoutine.frequency}
                    </span>
                    {countRoutineVideos(latestCoachRoutine) > 0 && (
                      <>
                        <span aria-hidden="true" className="text-slate-600">
                          ·
                        </span>
                        <RoutineVideoSymbol
                          count={countRoutineVideos(latestCoachRoutine)}
                          compact
                        />
                      </>
                    )}
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="truncate">Pulsa para abrir en Entreno</span>
                  </div>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {latestCoachRoutine && (
                <button
                  type="button"
                  onClick={() => onStartCoachRoutine(latestCoachRoutine)}
                  className="min-h-[46px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Dumbbell className="w-4 h-4" />
                  Abrir mi rutina
                </button>
              )}
              <button
                type="button"
                onClick={() => onNavigate('entreno')}
                className={`min-h-[46px] px-5 rounded-xl font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                  latestCoachRoutine
                    ? 'bg-[#131B28] hover:border-[#00A8FF] border border-white/15 text-white'
                    : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]'
                }`}
              >
                {activeExercisesCount > 0 ? 'Continuar entrenamiento' : 'Iniciar entrenamiento'}
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </section>

      {/* 4. Clases Reservadas + Retos Gym Bro de Hoy */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Booked Classes (Right underneath training) */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <CalendarCheck className="w-5 h-5 text-[#00A8FF]" />
              <h2 className="text-lg font-bold text-white">Tus Clases Reservadas</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('clases')}
              className="text-xs font-semibold text-[#33C1FF] hover:underline cursor-pointer"
            >
              Ver todas
            </button>
          </div>

          {bookedClasses.length === 0 ? (
            <div className="rounded-xl bg-[#06080D] border border-white/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Sin clases reservadas</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Reserva Jiu-Jitsu, Boxeo o Jumping Fitness con antelación.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('clases')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF]/18 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] border border-[#00A8FF]/40 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Reservar clase
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/8 border-t border-white/8">
              {bookedClasses.map((session) => (
                <div
                  key={session.id}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[#33C1FF]">{session.discipline}</p>
                    <p className="text-sm font-bold text-white truncate">{session.title}</p>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3.5 h-3.5" />
                      {session.day} {session.time} · {session.durationMin} min · {session.instructor}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('clases')}
                    className="min-h-[36px] px-3 rounded-lg bg-[#131B28] hover:border-[#00A8FF] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer shrink-0"
                  >
                    Gestionar
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Today's Gym Bro Challenges */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Swords className="w-5 h-5 text-[#00A8FF]" />
              <h2 className="text-lg font-bold text-white">Retos Gym Bro de Hoy</h2>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('club')}
              className="text-xs font-semibold text-[#33C1FF] hover:underline cursor-pointer"
            >
              Ir a Gym Bro
            </button>
          </div>

          {todayPeerChallenges.length === 0 ? (
            <div className="rounded-xl bg-[#06080D] border border-white/8 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-white">Sin retos programados hoy</p>
                <p className="text-xs text-slate-400 mt-0.5">
                  Escanea el QR de un amigo en Club y rétale a un ejercicio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('club')}
                className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF]/18 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] border border-[#00A8FF]/40 text-xs font-bold cursor-pointer whitespace-nowrap"
              >
                Lanzar reto
              </button>
            </div>
          ) : (
            <div className="divide-y divide-white/8 border-t border-white/8">
              {todayPeerChallenges.map((duel) => {
                const opponentAlias = duel.opponentAlias || duel.opponentName;
                return (
                  <div
                    key={duel.id}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-semibold text-[#33C1FF]">
                        vs @{opponentAlias} ·{' '}
                        <span className="text-amber-300">
                          {duel.status === 'pendiente' ? 'Pendiente' : 'Aceptado'}
                        </span>
                      </p>
                      <p className="text-sm font-bold text-white truncate">
                        {duel.exerciseName || duel.workoutTitle}
                      </p>
                      <p className="text-xs text-slate-400 truncate">{duel.targetGoal}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onNavigate('club')}
                      className="min-h-[36px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold cursor-pointer shrink-0"
                    >
                      Ver reto
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>
    </div>
  );
};
