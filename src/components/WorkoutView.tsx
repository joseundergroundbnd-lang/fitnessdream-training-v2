import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  CalendarCheck,
  Check,
  CheckCircle2,
  Clock,
  Dumbbell,
  MessageSquare,
  Play,
  Plus,
  Send,
  Sparkles,
  Timer,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import {
  COACH_TEAM,
  DISCIPLINE_COACH_PROFILES,
  RECEPTION_CHAT_PROFILE,
  SINEGO_LOGO_URL,
  TELJU_LOGO_URL,
} from '../data/seedData';
import { buildStudentConfirmAttendanceReply } from '../utils/disciplineCoachLogic';
import { getMachineByCode, TELJU_MACHINES } from '../data/teljuCatalog';
import type {
  ActiveExercise,
  ClubOperationsConfig,
  CoachProfile,
  CoachRoutine,
  CompletedWorkout,
  DirectMessage,
  MemberProfile,
  MuscleGroup,
  RepSchemeMode,
  TeljuMachine,
} from '../types/gym';
import type { NotificationPermissionState } from '../utils/notifications';
import { CoachMessageThread, type SendDirectMessageResult } from './CoachMessageThread';
import {
  calculateBarbellPlates,
  calculateEstimated1RM,
  calculateWorkoutStats,
  formatSecondsClock,
} from '../utils/gymLogic';
import {
  COACH_EQUIPMENT_FILTERS,
  REST_SECONDS_PRESETS,
  STRENGTH_MUSCLE_GROUPS,
  filterExercisesByMuscleAndEquipment,
  formatPyramidSummary,
  normalizeEquipmentCategory,
} from '../utils/routineBuilder';
import {
  buildExerciseSnapshotsFromActive,
  getOnDutyCoachId,
} from '../utils/memberExperience';
import { getOnDutyCoachDisplayLabel } from '../utils/direccionLogic';

interface WorkoutViewProps {
  activeWorkoutTitle: string;
  activeExercises: ActiveExercise[];
  onUpdateExercises: (exercises: ActiveExercise[]) => void;
  onFinishWorkout: (summary: {
    title: string;
    totalVolumeKg: number;
    totalSets: number;
    durationMin: number;
  }) => void;
  todayCompletedWorkouts?: CompletedWorkout[];
  onViewTodayInRing?: () => void;
  activeCoach: CoachProfile;
  onSelectCoach: (coachId: string) => void;
  coachRoutines: CoachRoutine[];
  onLoadCoachRoutine: (routine: CoachRoutine) => void;
  profile: MemberProfile;
  directMessages: DirectMessage[];
  onSendDirectMessage: (
    msg: Omit<DirectMessage, 'id' | 'timestampLabel'>
  ) => Promise<SendDirectMessageResult | void> | SendDirectMessageResult | void;
  authUser?: User | null;
  onSignInGoogle?: () => Promise<void>;
  notificationPermission?: NotificationPermissionState;
  onRequestNotificationPermission?: () => Promise<void>;
  onTestNotification?: () => Promise<void>;
  requestedSubtab?: 'activo' | 'coach' | 'mensajes' | 'catalogo' | null;
  onConsumeRequestedSubtab?: () => void;
  requestedDisciplineChatId?: 'coach-jiujitsu' | 'coach-boxeo' | null;
  onConsumeRequestedDisciplineChat?: () => void;
  clubOperationsConfig?: ClubOperationsConfig;
}

const SELF_MUSCLE_GROUPS: MuscleGroup[] = [...STRENGTH_MUSCLE_GROUPS, 'Cardio'];

export const WorkoutView: React.FC<WorkoutViewProps> = ({
  activeWorkoutTitle,
  activeExercises,
  onUpdateExercises,
  onFinishWorkout,
  todayCompletedWorkouts = [],
  onViewTodayInRing,
  activeCoach,
  onSelectCoach,
  coachRoutines,
  onLoadCoachRoutine,
  profile,
  directMessages,
  onSendDirectMessage,
  authUser,
  onSignInGoogle,
  notificationPermission,
  onRequestNotificationPermission,
  onTestNotification,
  requestedSubtab,
  onConsumeRequestedSubtab,
  requestedDisciplineChatId,
  onConsumeRequestedDisciplineChat,
  clubOperationsConfig,
}) => {
  const [mode, setMode] = useState<'libre' | 'coach'>(
    requestedSubtab === 'coach' ||
      requestedSubtab === 'mensajes' ||
      Boolean(requestedDisciplineChatId)
      ? 'coach'
      : 'libre'
  );
  const [coachWindowTab, setCoachWindowTab] = useState<
    'chat' | 'rutinas' | 'recepcion' | 'coach-jiujitsu' | 'coach-boxeo'
  >(
    requestedDisciplineChatId
      ? requestedDisciplineChatId
      : requestedSubtab === 'mensajes'
        ? 'chat'
        : 'rutinas'
  );
  const [selectedCoachWindowOpen, setSelectedCoachWindowOpen] = useState<boolean>(true);

  useEffect(() => {
    if (!requestedDisciplineChatId) return;
    setMode('coach');
    setCoachWindowTab(requestedDisciplineChatId);
    setSelectedCoachWindowOpen(true);
    onConsumeRequestedDisciplineChat?.();
  }, [requestedDisciplineChatId, onConsumeRequestedDisciplineChat]);

  useEffect(() => {
    if (!requestedSubtab) return;
    if (requestedSubtab === 'coach') {
      setMode('coach');
      setCoachWindowTab('rutinas');
      setSelectedCoachWindowOpen(true);
    } else if (requestedSubtab === 'mensajes') {
      setMode('coach');
      setCoachWindowTab('chat');
      setSelectedCoachWindowOpen(true);
    } else {
      setMode('libre');
    }
    onConsumeRequestedSubtab?.();
  }, [requestedSubtab, onConsumeRequestedSubtab]);

  // On-duty coach helper (prefers live selection configured by Reception)
  const fallbackDuty = useMemo(() => getOnDutyCoachId(), []);
  const onDutyInfo = useMemo(() => {
    if (!clubOperationsConfig) {
      return {
        onDutyCoachId: fallbackDuty.coachId,
        shiftLabel: fallbackDuty.shiftLabel,
        shiftNote: undefined as string | undefined,
      };
    }
    return {
      onDutyCoachId: clubOperationsConfig.onDutyCoachId,
      shiftLabel: getOnDutyCoachDisplayLabel(clubOperationsConfig.onDutyCoachId),
      shiftNote: clubOperationsConfig.shiftNote,
    };
  }, [clubOperationsConfig, fallbackDuty]);

  // Quick routine request form inside Coach window
  const [routineRequestFocus, setRoutineRequestFocus] = useState<string>('Tren Superior · Telju');
  const [routineRequestArrival, setRoutineRequestArrival] = useState<string>('en 30 minutos');
  const [routineRequestSent, setRoutineRequestSent] = useState<string | null>(null);
  const [sendingRequest, setSendingRequest] = useState(false);

  // Coach-style Self-Workout Builder State ("Por tu cuenta")
  const [showBuilder, setShowBuilder] = useState<boolean>(true);
  const [selectedMuscle, setSelectedMuscle] = useState<MuscleGroup>('Pecho');
  const [selectedEquipment, setSelectedEquipment] = useState<
    'todos' | 'Máquinas Telju' | 'Mancuernas y Barra' | 'Polea'
  >('Máquinas Telju');
  const [selectedMachineCode, setSelectedMachineCode] = useState<string>('');
  const [builderSets, setBuilderSets] = useState<number>(4);
  const [builderRepScheme, setBuilderRepScheme] = useState<RepSchemeMode>('fijas');
  const [builderReps, setBuilderReps] = useState<number>(10);
  const [builderWeightKg, setBuilderWeightKg] = useState<number>(40);
  const [builderRestSec, setBuilderRestSec] = useState<number>(90);

  // Active session tools
  const [restSecondsLeft, setRestSecondsLeft] = useState<number>(0);
  const [restTotal, setRestTotal] = useState<number>(90);
  const [showPlateCalc, setShowPlateCalc] = useState(false);
  const [plateTargetKg, setPlateTargetKg] = useState<number>(100);
  const [plateBarKg, setPlateBarKg] = useState<number>(20);
  const [feedbackBanner, setFeedbackBanner] = useState<string | null>(null);

  useEffect(() => {
    if (restSecondsLeft <= 0) return;
    const id = window.setInterval(() => {
      setRestSecondsLeft((s) => (s <= 1 ? 0 : s - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [restSecondsLeft]);

  const builderExercises: TeljuMachine[] = useMemo(() => {
    if (selectedMuscle === 'Cardio') {
      return TELJU_MACHINES.filter((m) => m.trackingMode === 'cardio');
    }
    const exact = filterExercisesByMuscleAndEquipment(
      TELJU_MACHINES,
      selectedMuscle,
      selectedEquipment
    );
    if (exact.length > 0) return exact;
    return TELJU_MACHINES.filter((m) => m.muscleGroup === selectedMuscle);
  }, [selectedMuscle, selectedEquipment]);

  useEffect(() => {
    if (builderExercises.length === 0) return;
    if (!builderExercises.some((m) => m.code === selectedMachineCode)) {
      setSelectedMachineCode(builderExercises[0].code);
      if (builderExercises[0].trackingMode === 'cardio') {
        setBuilderSets(1);
        setBuilderReps(20);
        setBuilderWeightKg(8);
        setBuilderRestSec(60);
      }
    }
  }, [builderExercises, selectedMachineCode]);

  const activeBuilderMachine = useMemo(
    () => builderExercises.find((m) => m.code === selectedMachineCode) ?? builderExercises[0],
    [builderExercises, selectedMachineCode]
  );

  const stats = useMemo(() => calculateWorkoutStats(activeExercises), [activeExercises]);
  const plateBreakdown = useMemo(
    () => calculateBarbellPlates(plateTargetKg, plateBarKg),
    [plateTargetKg, plateBarKg]
  );

  const showToast = (msg: string) => {
    setFeedbackBanner(msg);
    window.setTimeout(() => setFeedbackBanner(null), 3500);
  };

  const handleAddConfiguredExercise = () => {
    if (!activeBuilderMachine) return;
    const isCardio = activeBuilderMachine.trackingMode === 'cardio';
    const setsCount = isCardio ? Math.max(1, Math.min(5, builderSets)) : Math.max(1, Math.min(10, builderSets));

    const sets = Array.from({ length: setsCount }, (_, idx) => {
      const pyramidReps =
        !isCardio && builderRepScheme === 'piramide'
          ? Math.max(4, builderReps - idx * 2)
          : builderReps;
      const pyramidWeight =
        !isCardio && builderRepScheme === 'piramide'
          ? Math.round((builderWeightKg + idx * 5) * 2) / 2
          : builderWeightKg;
      return {
        id: `self-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
        weightKg: pyramidWeight,
        reps: pyramidReps,
        rir: 2,
        completed: false,
        previous: isCardio
          ? `Nivel ${pyramidWeight} · ${pyramidReps} min`
          : `${pyramidWeight} kg × ${pyramidReps}`,
      };
    });

    const newExercise: ActiveExercise = {
      id: `ex-${activeBuilderMachine.code}-${Date.now()}`,
      machineCode: activeBuilderMachine.code,
      machineName: activeBuilderMachine.name,
      category: activeBuilderMachine.category,
      trackingMode: activeBuilderMachine.trackingMode,
      muscleGroup: activeBuilderMachine.muscleGroup,
      restSeconds: builderRestSec,
      repScheme: isCardio ? 'fijas' : builderRepScheme,
      coachNote: activeBuilderMachine.tip,
      sets,
    };

    onUpdateExercises([...activeExercises, newExercise]);
    showToast(
      `Añadido «${activeBuilderMachine.name}» (${setsCount} × ${
        isCardio ? `${builderReps} min` : `${builderReps} reps · ${builderWeightKg} kg`
      }).`
    );
  };

  const handleToggleSet = (exId: string, setId: string, restSec: number) => {
    let becameCompleted = false;
    const next = activeExercises.map((ex) => {
      if (ex.id !== exId) return ex;
      return {
        ...ex,
        sets: ex.sets.map((s) => {
          if (s.id !== setId) return s;
          becameCompleted = !s.completed;
          return { ...s, completed: !s.completed };
        }),
      };
    });
    onUpdateExercises(next);
    if (becameCompleted) {
      setRestTotal(restSec);
      setRestSecondsLeft(restSec);
    }
  };

  const handleUpdateSetField = (
    exId: string,
    setId: string,
    field: 'weightKg' | 'reps' | 'rir',
    value: number
  ) => {
    const safeVal = Number.isFinite(value) ? Math.max(0, value) : 0;
    onUpdateExercises(
      activeExercises.map((ex) =>
        ex.id !== exId
          ? ex
          : {
              ...ex,
              sets: ex.sets.map((s) => (s.id === setId ? { ...s, [field]: safeVal } : s)),
            }
      )
    );
  };

  const handleAddSet = (exId: string) => {
    onUpdateExercises(
      activeExercises.map((ex) => {
        if (ex.id !== exId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [
            ...ex.sets,
            {
              id: `set-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              weightKg: last ? last.weightKg : ex.trackingMode === 'cardio' ? 8 : 30,
              reps: last ? last.reps : ex.trackingMode === 'cardio' ? 15 : 10,
              rir: last ? last.rir : 2,
              completed: false,
              previous: last
                ? ex.trackingMode === 'cardio'
                  ? `Nivel ${last.weightKg} · ${last.reps} min`
                  : `${last.weightKg} kg × ${last.reps}`
                : 'Nueva',
            },
          ],
        };
      })
    );
  };

  const handleRemoveExercise = (exId: string) => {
    onUpdateExercises(activeExercises.filter((ex) => ex.id !== exId));
  };

  const handleFinishSession = () => {
    if (activeExercises.length === 0) {
      showToast('Añade al menos un ejercicio antes de marcar la rutina como terminada.');
      return;
    }
    const snap = buildExerciseSnapshotsFromActive(activeExercises);
    const resolvedTitle =
      activeWorkoutTitle.trim() ||
      (snap.muscleGroups.length > 0
        ? `Entreno ${snap.muscleGroups.slice(0, 2).join(' + ')}`
        : 'Entrenamiento del día');

    onFinishWorkout({
      title: resolvedTitle,
      totalVolumeKg: snap.effectiveVolumeKg,
      totalSets: snap.effectiveCompletedSets,
      durationMin: Math.max(25, snap.effectiveCompletedSets * 4 + snap.effectiveCardioMin),
    });
    setRestSecondsLeft(0);
    showToast(
      `Rutina terminada y pasada al Aro Semanal: ${snap.effectiveVolumeKg.toLocaleString('es-ES')} kg${
        snap.effectiveCardioMin > 0 ? ` + ${snap.effectiveCardioMin} min cardio` : ''
      }.`
    );
  };

  const handleSendRoutineRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setSendingRequest(true);
    try {
      await onSendDirectMessage({
        coachId: activeCoach.id,
        memberId: 'current-user',
        senderRole: 'member',
        senderName: profile.name,
        senderAvatar: profile.avatarUrl,
        kind: 'text',
        topicTag: 'Solicitud de rutina',
        text: `Hola Coach ${activeCoach.name.split(' ')[0]}, llego ${routineRequestArrival}. ¿Me preparas una rutina de ${routineRequestFocus} para cuando entre en sala?`,
      });
      setRoutineRequestSent(
        `Solicitud enviada a Coach ${activeCoach.name}. Cuando te la envíe aparecerá en tu Inicio y aquí abajo.`
      );
      setCoachWindowTab('chat');
      window.setTimeout(() => setRoutineRequestSent(null), 4500);
    } finally {
      setSendingRequest(false);
    }
  };

  const selectedCoachRoutines = useMemo(
    () => coachRoutines.filter((r) => r.coachId === activeCoach.id),
    [coachRoutines, activeCoach.id]
  );

  return (
    <div className="space-y-6">
      {/* Top Header + Clear 2-Path Selector: Por tu cuenta vs Con Coach */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs font-semibold text-[#33C1FF]">
              Entrenamiento FitnessDreams · Máquinas Telju, Mancuernas, Polea y Cardio
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.01em] text-white mt-1">
              ¿Cómo entrenas hoy?
            </h1>
          </div>
          <img
            src={TELJU_LOGO_URL}
            alt="Telju Fitness"
            referrerPolicy="no-referrer"
            className="hidden sm:block h-11 w-auto rounded-lg object-contain border border-white/10"
          />
        </div>
      </div>

      {/* 2 Big Intuitive Choice Cards */}
      <div
        className="grid grid-cols-1 sm:grid-cols-2 gap-4"
        role="tablist"
        aria-label="Elegir modo de entrenamiento"
      >
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'libre'}
          onClick={() => setMode('libre')}
          className={`rounded-2xl p-5 border text-left transition-all cursor-pointer flex items-center justify-between gap-4 ${
            mode === 'libre'
              ? 'bg-[#00A8FF]/15 border-[#00A8FF] ring-1 ring-[#00A8FF]/30'
              : 'bg-[#0D121B] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#33C1FF]">Opción 1 · Entreno libre</p>
            <p className="text-xl font-bold text-white">Por tu cuenta</p>
            <p className="text-xs text-slate-400">
              Elige grupo muscular, máquina/mancuerna/polea, series, reps, peso y guarda en tu Aro.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 flex items-center justify-center shrink-0">
            <Dumbbell className="w-6 h-6 text-[#33C1FF]" />
          </div>
        </button>

        <button
          type="button"
          role="tab"
          aria-selected={mode === 'coach'}
          onClick={() => {
            setMode('coach');
            setSelectedCoachWindowOpen(true);
          }}
          className={`rounded-2xl p-5 border text-left transition-all cursor-pointer flex items-center justify-between gap-4 ${
            mode === 'coach'
              ? 'bg-[#00A8FF]/15 border-[#00A8FF] ring-1 ring-[#00A8FF]/30'
              : 'bg-[#0D121B] border-white/10 hover:border-white/25'
          }`}
        >
          <div className="space-y-1">
            <p className="text-xs font-bold text-[#33C1FF]">
              Opción 2 · Rutina personal y dudas
            </p>
            <p className="text-xl font-bold text-white">Con Coach</p>
            <p className="text-xs text-slate-400">
              Pide tu rutina al coach de turno antes de llegar, habla por texto/audio y abre tus rutinas.
            </p>
          </div>
          <div className="w-12 h-12 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 flex items-center justify-center shrink-0">
            <MessageSquare className="w-6 h-6 text-[#33C1FF]" />
          </div>
        </button>
      </div>

      {feedbackBanner && (
        <div
          role="status"
          className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-4 py-3 text-sm text-white flex items-center justify-between gap-3"
        >
          <span>{feedbackBanner}</span>
          <button
            type="button"
            onClick={() => setFeedbackBanner(null)}
            aria-label="Cerrar aviso"
            className="text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PATH 1: POR TU CUENTA (Coach-style Exercise Builder + Active Session) */}
      {/* ===================================================================== */}
      {mode === 'libre' && (
        <div className="space-y-6">
          {/* Coach-style Structured Exercise Picker */}
          <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/30 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#33C1FF]">
                  Constructor de entreno · Igual que tu Coach
                </p>
                <h2 className="text-xl font-bold text-white">
                  Añadir ejercicios por grupo muscular y equipo
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowBuilder((v) => !v)}
                className="min-h-[38px] px-3 rounded-lg bg-[#131B28] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                {showBuilder ? 'Ocultar selector' : 'Mostrar selector'}
              </button>
            </div>

            {showBuilder && (
              <div className="space-y-4 pt-2 border-t border-white/8">
                {/* 1. Muscle Group Pills */}
                <div className="space-y-2">
                  <p className="text-xs font-semibold text-slate-300">1. Grupo muscular</p>
                  <div className="flex flex-wrap gap-1.5" role="group" aria-label="Elegir grupo muscular">
                    {SELF_MUSCLE_GROUPS.map((group) => {
                      const active = selectedMuscle === group;
                      return (
                        <button
                          key={group}
                          type="button"
                          onClick={() => setSelectedMuscle(group)}
                          aria-pressed={active}
                          className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                              : 'bg-[#06080D] text-slate-300 border border-white/10 hover:text-white'
                          }`}
                        >
                          {group}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Equipment Filter (Máquinas Telju / Mancuernas y Barra / Polea) */}
                {selectedMuscle !== 'Cardio' && (
                  <div className="space-y-2">
                    <p className="text-xs font-semibold text-slate-300">2. Tipo de equipamiento</p>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-4 gap-2"
                      role="group"
                      aria-label="Elegir tipo de equipamiento"
                    >
                      {COACH_EQUIPMENT_FILTERS.map((eq) => {
                        const active = selectedEquipment === eq;
                        const label = eq === 'todos' ? 'Todo' : eq;
                        return (
                          <button
                            key={eq}
                            type="button"
                            onClick={() => setSelectedEquipment(eq)}
                            aria-pressed={active}
                            className={`min-h-[42px] px-3 rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#00A8FF]/18 border-[#00A8FF] text-[#33C1FF]'
                                : 'bg-[#06080D] border-white/10 text-slate-300 hover:text-white'
                            }`}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* 3. Exercise + Sets / Reps / Weight / Rest */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-end">
                  <div className="lg:col-span-5">
                    <label
                      htmlFor="self-exercise-select"
                      className="block text-xs text-slate-300 font-semibold mb-1.5"
                    >
                      3. Ejercicio disponible ({builderExercises.length})
                    </label>
                    <select
                      id="self-exercise-select"
                      value={activeBuilderMachine?.code ?? ''}
                      onChange={(e) => setSelectedMachineCode(e.target.value)}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-sm text-white focus:outline-none focus:border-[#00A8FF]"
                    >
                      {builderExercises.map((m) => (
                        <option key={m.code} value={m.code}>
                          {m.name} ({m.code})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="lg:col-span-2">
                    <label htmlFor="self-sets" className="block text-xs text-slate-400 mb-1.5">
                      {activeBuilderMachine?.trackingMode === 'cardio' ? 'Bloques' : 'Series'}
                    </label>
                    <input
                      id="self-sets"
                      type="number"
                      min={1}
                      max={10}
                      value={builderSets}
                      onChange={(e) => setBuilderSets(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-sm font-mono text-white focus:outline-none focus:border-[#00A8FF]"
                    />
                  </div>

                  <div className="lg:col-span-2">
                    <label htmlFor="self-reps" className="block text-xs text-slate-400 mb-1.5">
                      {activeBuilderMachine?.trackingMode === 'cardio' ? 'Minutos' : 'Reps'}
                    </label>
                    <input
                      id="self-reps"
                      type="number"
                      min={1}
                      max={120}
                      value={builderReps}
                      onChange={(e) => setBuilderReps(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-sm font-mono text-white focus:outline-none focus:border-[#00A8FF]"
                    />
                  </div>

                  <div className="lg:col-span-3">
                    <label htmlFor="self-weight" className="block text-xs text-slate-400 mb-1.5">
                      {activeBuilderMachine?.trackingMode === 'cardio' ? 'Nivel / Incl.' : 'Peso (kg)'}
                    </label>
                    <input
                      id="self-weight"
                      type="number"
                      min={0}
                      step={activeBuilderMachine?.trackingMode === 'cardio' ? 1 : 2.5}
                      value={builderWeightKg}
                      onChange={(e) => setBuilderWeightKg(Number(e.target.value))}
                      className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/15 px-3 text-sm font-mono text-white focus:outline-none focus:border-[#00A8FF]"
                    />
                  </div>
                </div>

                {/* Scheme & Rest Row */}
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <div className="flex flex-wrap items-center gap-3">
                    {activeBuilderMachine?.trackingMode !== 'cardio' && (
                      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#06080D] border border-white/10">
                        <button
                          type="button"
                          onClick={() => setBuilderRepScheme('fijas')}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            builderRepScheme === 'fijas'
                              ? 'bg-[#00A8FF] text-[#04070D]'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Series fijas
                        </button>
                        <button
                          type="button"
                          onClick={() => setBuilderRepScheme('piramide')}
                          className={`min-h-[34px] px-3 rounded-lg text-xs font-semibold cursor-pointer ${
                            builderRepScheme === 'piramide'
                              ? 'bg-[#00A8FF] text-[#04070D]'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          Pirámide
                        </button>
                      </div>
                    )}

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-slate-400">Descanso:</span>
                      {REST_SECONDS_PRESETS.slice(0, 4).map((sec) => (
                        <button
                          key={sec}
                          type="button"
                          onClick={() => setBuilderRestSec(sec)}
                          className={`min-h-[34px] px-2.5 rounded-lg text-xs font-mono cursor-pointer border ${
                            builderRestSec === sec
                              ? 'bg-[#00A8FF]/20 border-[#00A8FF] text-[#33C1FF] font-bold'
                              : 'bg-[#06080D] border-white/10 text-slate-400 hover:text-white'
                          }`}
                        >
                          {sec}s
                        </button>
                      ))}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={handleAddConfiguredExercise}
                    className="min-h-[44px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-4 h-4" />
                    Añadir a mi entreno
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Active Session Summary Bar */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <p className="text-xs font-semibold text-[#33C1FF]">
                {activeExercises.length > 0 ? 'Sesión en curso' : 'Rutina de hoy'}
              </p>
              <h2 className="text-2xl font-bold text-white">
                {activeWorkoutTitle.trim() ||
                  (activeExercises.length > 0
                    ? 'Entreno libre del día'
                    : todayCompletedWorkouts.length > 0
                    ? 'Entrenamiento de hoy terminado'
                    : 'Sin rutina activa hoy')}
              </h2>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-300">
                <span>
                  Series hechas:{' '}
                  <strong className="font-mono tabular-nums text-white">
                    {stats.completedSets}/{stats.totalSets}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Volumen:{' '}
                  <strong className="font-mono tabular-nums text-[#33C1FF]">
                    {stats.totalVolumeKg.toLocaleString('es-ES')} kg
                  </strong>
                </span>
                {stats.totalCardioMin > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      Cardio:{' '}
                      <strong className="font-mono tabular-nums text-[#33C1FF]">
                        {stats.totalCardioMin} min
                      </strong>
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => setShowPlateCalc((v) => !v)}
                className="min-h-[44px] px-4 rounded-xl bg-[#131B28] hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Calculator className="w-4 h-4 text-[#00A8FF]" />
                Discos
              </button>
              <button
                type="button"
                onClick={() => {
                  setRestTotal(90);
                  setRestSecondsLeft(90);
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#131B28] hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-semibold flex items-center gap-2 cursor-pointer whitespace-nowrap"
              >
                <Timer className="w-4 h-4 text-[#00A8FF]" />
                Descanso 90s
              </button>
              <button
                type="button"
                onClick={handleFinishSession}
                disabled={activeExercises.length === 0}
                className={`min-h-[44px] px-5 rounded-xl text-xs font-bold flex items-center gap-2 whitespace-nowrap transition-colors ${
                  activeExercises.length === 0
                    ? 'bg-[#131B28] text-slate-500 border border-white/10 cursor-not-allowed'
                    : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] cursor-pointer'
                }`}
              >
                <Check className="w-4 h-4" />
                Rutina terminada · Guardar en Aro
              </button>
            </div>
          </div>

          {/* Active Rest Timer */}
          {restSecondsLeft > 0 && (
            <div className="rounded-xl bg-[#0D121B] border border-[#00A8FF]/50 px-5 py-3.5 flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Clock className="w-5 h-5 text-[#00A8FF]" />
                <div>
                  <p className="text-xs text-slate-400">Descanso</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-white">
                    {formatSecondsClock(restSecondsLeft)}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setRestSecondsLeft((s) => s + 30)}
                  className="min-h-[40px] px-3 rounded-lg bg-[#131B28] text-xs font-mono text-white hover:bg-white/10 cursor-pointer"
                >
                  +30s
                </button>
                <button
                  type="button"
                  onClick={() => setRestSecondsLeft(0)}
                  className="min-h-[40px] px-3 rounded-lg bg-white/8 text-xs font-medium text-slate-300 hover:text-white cursor-pointer"
                >
                  Omitir
                </button>
              </div>
              <div className="w-full h-1.5 rounded-full bg-[#131B28] overflow-hidden">
                <div
                  className="h-full bg-[#00A8FF] transition-all duration-300"
                  style={{
                    width: `${Math.min(100, (restSecondsLeft / Math.max(1, restTotal)) * 100)}%`,
                  }}
                />
              </div>
            </div>
          )}

          {/* Plate Calculator */}
          {showPlateCalc && (
            <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/30 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-white">Calculadora de Discos Iron Captain</h3>
                <button
                  type="button"
                  onClick={() => setShowPlateCalc(false)}
                  aria-label="Cerrar calculadora de discos"
                  className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label htmlFor="plate-target" className="block text-xs text-slate-400 mb-1.5">
                    Peso total objetivo (kg)
                  </label>
                  <input
                    id="plate-target"
                    type="number"
                    min={20}
                    step={2.5}
                    value={plateTargetKg}
                    onChange={(e) => setPlateTargetKg(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm font-mono text-white"
                  />
                </div>
                <div>
                  <label htmlFor="bar-weight" className="block text-xs text-slate-400 mb-1.5">
                    Barra / carro
                  </label>
                  <select
                    id="bar-weight"
                    value={plateBarKg}
                    onChange={(e) => setPlateBarKg(Number(e.target.value))}
                    className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm font-mono text-white"
                  >
                    <option value={20}>Barra Olímpica (20 kg)</option>
                    <option value={15}>Barra Técnica (15 kg)</option>
                    <option value={0}>Máquina palanca (0 kg)</option>
                  </select>
                </div>
                <div className="rounded-xl bg-[#131B28] px-4 py-3 border border-white/8">
                  <p className="text-xs text-slate-400">Por cada lado</p>
                  <p className="text-sm font-mono font-semibold text-[#33C1FF] mt-0.5">
                    {plateBreakdown.perSide.length > 0
                      ? plateBreakdown.perSide.map((p) => `${p.count}× ${p.plateKg} kg`).join(' + ')
                      : 'Solo barra'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Active Exercises Cards */}
          {activeExercises.length === 0 ? (
            todayCompletedWorkouts.length > 0 ? (
              <div className="rounded-2xl bg-emerald-950/20 border border-emerald-500/35 p-6 sm:p-8 text-center space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-emerald-500/15 border border-emerald-400/40 flex items-center justify-center mx-auto">
                  <CheckCircle2 className="w-6 h-6 text-emerald-400" />
                </div>
                <div className="space-y-1">
                  <p className="text-lg font-bold text-white">
                    ¡Rutina de hoy terminada y pasada al Aro Semanal!
                  </p>
                  <p className="text-xs text-slate-300 max-w-md mx-auto">
                    «{todayCompletedWorkouts[0].title}» ({todayCompletedWorkouts[0].totalSets} series
                    · {todayCompletedWorkouts[0].totalVolumeKg.toLocaleString('es-ES')} kg) ya está
                    guardada en el día de hoy de tu Aro Semanal.
                  </p>
                </div>
                <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
                  {onViewTodayInRing && (
                    <button
                      type="button"
                      onClick={onViewTodayInRing}
                      className="min-h-[44px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <CalendarCheck className="w-4 h-4" />
                      Ver mi rutina en el Aro Semanal
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-8 text-center space-y-2">
                <p className="text-base font-bold text-white">Añade tu primer ejercicio arriba</p>
                <p className="text-xs text-slate-400">
                  O cambia a «Con Coach» para cargar una rutina personalizada de Javi o Joel.
                </p>
              </div>
            )
          ) : (
            <div className="space-y-4">
              {activeExercises.map((ex) => {
                const isCardio = ex.trackingMode === 'cardio';
                const bestSet = isCardio
                  ? ex.sets.reduce((acc, s) => acc + s.reps, 0)
                  : ex.sets.reduce((best, s) => {
                      const est = calculateEstimated1RM(s.weightKg, s.reps);
                      return est > best ? est : best;
                    }, 0);

                return (
                  <div
                    key={ex.id}
                    className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-xs text-[#33C1FF] font-mono">
                          {ex.category} · {ex.machineCode} · {ex.muscleGroup}
                        </p>
                        <h3 className="text-xl font-bold text-white mt-0.5">{ex.machineName}</h3>
                        {ex.coachNote && (
                          <p className="text-xs text-slate-400 mt-1">{ex.coachNote}</p>
                        )}
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="text-xs text-slate-400 font-mono tabular-nums">
                          {isCardio ? `${bestSet} min` : `1RM est. ${bestSet} kg`}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveExercise(ex.id)}
                          aria-label={`Quitar ${ex.machineName}`}
                          className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-lg text-slate-500 hover:text-rose-400 hover:bg-white/5 cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse min-w-[460px]">
                        <thead>
                          <tr className="border-b border-white/8 text-[11px] text-slate-400">
                            <th className="py-2 pr-2 font-medium w-12">
                              {isCardio ? 'Bloque' : 'Serie'}
                            </th>
                            <th className="py-2 px-2 font-medium">Referencia</th>
                            <th className="py-2 px-2 font-medium w-28">
                              {isCardio ? 'Nivel' : 'Peso (kg)'}
                            </th>
                            <th className="py-2 px-2 font-medium w-24">
                              {isCardio ? 'Minutos' : 'Reps'}
                            </th>
                            <th className="py-2 pl-2 font-medium text-right w-24">Hecha</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/6">
                          {ex.sets.map((s, idx) => (
                            <tr
                              key={s.id}
                              className={s.completed ? 'bg-[#00A8FF]/[0.06]' : undefined}
                            >
                              <td className="py-2.5 pr-2 font-mono tabular-nums text-xs text-slate-400">
                                {idx + 1}
                              </td>
                              <td className="py-2.5 px-2 font-mono tabular-nums text-xs text-slate-400">
                                {s.previous ?? '—'}
                              </td>
                              <td className="py-2.5 px-2">
                                <input
                                  type="number"
                                  min={0}
                                  step={isCardio ? 1 : 2.5}
                                  aria-label={`${
                                    isCardio ? 'Nivel' : 'Peso'
                                  } serie ${idx + 1} de ${ex.machineName}`}
                                  value={s.weightKg}
                                  onChange={(e) =>
                                    handleUpdateSetField(
                                      ex.id,
                                      s.id,
                                      'weightKg',
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-24 min-h-[40px] rounded-lg bg-[#06080D] border border-white/10 px-2.5 text-sm font-mono text-white focus:outline-none focus:border-[#00A8FF]"
                                />
                              </td>
                              <td className="py-2.5 px-2">
                                <input
                                  type="number"
                                  min={0}
                                  aria-label={`${
                                    isCardio ? 'Minutos' : 'Repeticiones'
                                  } serie ${idx + 1} de ${ex.machineName}`}
                                  value={s.reps}
                                  onChange={(e) =>
                                    handleUpdateSetField(
                                      ex.id,
                                      s.id,
                                      'reps',
                                      Number(e.target.value)
                                    )
                                  }
                                  className="w-20 min-h-[40px] rounded-lg bg-[#06080D] border border-white/10 px-2.5 text-sm font-mono text-white focus:outline-none focus:border-[#00A8FF]"
                                />
                              </td>
                              <td className="py-2.5 pl-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleToggleSet(ex.id, s.id, ex.restSeconds)}
                                  aria-label={`Completar serie ${idx + 1} de ${ex.machineName}`}
                                  aria-pressed={s.completed}
                                  className={`min-h-[40px] min-w-[44px] inline-flex items-center justify-center rounded-lg cursor-pointer ${
                                    s.completed
                                      ? 'bg-[#00A8FF] text-[#04070D]'
                                      : 'bg-[#131B28] text-slate-400 hover:text-white border border-white/10'
                                  }`}
                                >
                                  <Check className="w-4 h-4 stroke-[2.5]" />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleAddSet(ex.id)}
                      className="min-h-[40px] px-3.5 rounded-lg bg-white/5 hover:bg-white/10 text-xs font-medium text-slate-200 flex items-center gap-1.5 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5 text-[#00A8FF]" />
                      {isCardio ? 'Añadir bloque' : 'Añadir serie'}
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* PATH 2: CON COACH (On-Duty Selector -> Dedicated Coach Window)         */}
      {/* ===================================================================== */}
      {mode === 'coach' && (
        <div className="space-y-6">
          {/* Coach Selector Cards highlighting who is on duty right now */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-emerald-300 flex items-center gap-1.5">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  {onDutyInfo.shiftLabel}
                  {onDutyInfo.shiftNote ? ` · ${onDutyInfo.shiftNote}` : ''}
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
                  Elige tu Coach en sala
                </h2>
              </div>
              <span className="text-xs text-slate-400">
                Configurado en directo por Recepción
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {COACH_TEAM.map((coach) => {
                const isSelected = activeCoach.id === coach.id && coachWindowTab !== 'recepcion';
                const isOnDutyNow =
                  onDutyInfo.onDutyCoachId === coach.id || onDutyInfo.onDutyCoachId === 'ambos';
                const count = coachRoutines.filter((r) => r.coachId === coach.id).length;

                return (
                  <button
                    key={coach.id}
                    type="button"
                    onClick={() => {
                      onSelectCoach(coach.id);
                      if (coachWindowTab === 'recepcion') setCoachWindowTab('rutinas');
                      setSelectedCoachWindowOpen(true);
                    }}
                    className={`rounded-2xl p-4 border text-left flex items-center gap-4 transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#00A8FF]/14 border-[#00A8FF] ring-1 ring-[#00A8FF]/30'
                        : 'bg-[#06080D] border-white/10 hover:border-white/25'
                    }`}
                  >
                    <img
                      src={coach.avatarUrl}
                      alt={`Coach ${coach.name}`}
                      referrerPolicy="no-referrer"
                      className="w-18 h-22 rounded-xl object-cover object-top border-2 border-[#00A8FF] shrink-0"
                    />
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-lg font-bold text-white leading-tight">{coach.name}</h3>
                        {isOnDutyNow && (
                          <span className="text-[11px] font-bold text-emerald-400">
                            · Disponible ahora en sala
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#33C1FF] font-medium">{coach.role}</p>
                      <p className="text-xs text-slate-400">{coach.specialty}</p>
                      <p className="text-[11px] font-mono text-slate-300 pt-1">
                        {count} {count === 1 ? 'rutina recibida' : 'rutinas recibidas'} · Pulsa para hablar
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Dedicated Window Once a Coach is Selected */}
          {selectedCoachWindowOpen && (
            <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/40 overflow-hidden">
              {/* Coach Window Header */}
              <div className="p-5 bg-[#06080D] border-b border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex items-center gap-3.5">
                  <img
                    src={activeCoach.avatarUrl}
                    alt={`Coach ${activeCoach.name}`}
                    referrerPolicy="no-referrer"
                    className="w-12 h-14 rounded-xl object-cover object-top border border-[#00A8FF]"
                  />
                  <div>
                    <p className="text-xs font-semibold text-[#33C1FF]">
                      Ventana directa con tu Coach
                    </p>
                    <h3 className="text-xl font-bold text-white">Coach {activeCoach.name}</h3>
                  </div>
                </div>

                <div
                  className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0D121B] border border-white/10 self-start"
                  role="tablist"
                  aria-label="Opciones con el Coach seleccionado"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={coachWindowTab === 'rutinas'}
                    onClick={() => setCoachWindowTab('rutinas')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      coachWindowTab === 'rutinas'
                        ? 'bg-[#00A8FF] text-[#04070D]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Rutinas ({coachRoutines.length})
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={coachWindowTab === 'chat'}
                    onClick={() => setCoachWindowTab('chat')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      coachWindowTab === 'chat'
                        ? 'bg-[#00A8FF] text-[#04070D]'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Chat Coach
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={coachWindowTab === 'coach-jiujitsu'}
                    onClick={() => setCoachWindowTab('coach-jiujitsu')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      coachWindowTab === 'coach-jiujitsu'
                        ? 'bg-red-600 text-white'
                        : 'text-red-300 hover:text-white'
                    }`}
                  >
                    Sensei Pepe (BJJ)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={coachWindowTab === 'coach-boxeo'}
                    onClick={() => setCoachWindowTab('coach-boxeo')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      coachWindowTab === 'coach-boxeo'
                        ? 'bg-red-600 text-white'
                        : 'text-rose-200 hover:text-white'
                    }`}
                  >
                    Coach Boxeo
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={coachWindowTab === 'recepcion'}
                    onClick={() => setCoachWindowTab('recepcion')}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                      coachWindowTab === 'recepcion'
                        ? 'bg-amber-400 text-[#04070D]'
                        : 'text-amber-200/90 hover:text-white'
                    }`}
                  >
                    Recepción
                  </button>
                </div>
              </div>

              <div className="p-5 space-y-5">
                {/* Quick Request Routine Before Arriving */}
                <form
                  onSubmit={(e) => void handleSendRoutineRequest(e)}
                  className="rounded-xl bg-[#06080D] border border-[#00A8FF]/30 p-4 space-y-3"
                >
                  <p className="text-xs font-bold text-[#33C1FF] flex items-center gap-1.5">
                    <Sparkles className="w-4 h-4" />
                    Pedir rutina personal a {activeCoach.name.split(' ')[0]} para cuando llegues
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <select
                      aria-label="Grupo o enfoque de rutina"
                      value={routineRequestFocus}
                      onChange={(e) => setRoutineRequestFocus(e.target.value)}
                      className="sm:col-span-5 min-h-[42px] rounded-xl bg-[#0D121B] border border-white/12 px-3 text-xs text-white focus:outline-none focus:border-[#00A8FF]"
                    >
                      <option value="Tren Superior · Telju">Tren Superior · Máquinas Telju</option>
                      <option value="Glúteo y Pierna · Telju">Glúteo y Pierna · Telju</option>
                      <option value="Full Body 45 min">Full Body 45 min</option>
                      <option value="Pecho, Hombro y Tríceps">Pecho, Hombro y Tríceps</option>
                      <option value="Espalda y Bíceps">Espalda y Bíceps</option>
                      <option value="Cardio + Core">Cardio + Core</option>
                    </select>
                    <select
                      aria-label="Cuándo llegas al gimnasio"
                      value={routineRequestArrival}
                      onChange={(e) => setRoutineRequestArrival(e.target.value)}
                      className="sm:col-span-4 min-h-[42px] rounded-xl bg-[#0D121B] border border-white/12 px-3 text-xs text-white focus:outline-none focus:border-[#00A8FF]"
                    >
                      <option value="en 15 minutos">Llego en 15 min</option>
                      <option value="en 30 minutos">Llego en 30 min</option>
                      <option value="en 1 hora">Llego en 1 hora</option>
                      <option value="esta tarde">Voy esta tarde</option>
                      <option value="mañana por la mañana">Voy mañana</option>
                    </select>
                    <button
                      type="submit"
                      disabled={sendingRequest}
                      className="sm:col-span-3 min-h-[42px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-50 text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Pedir rutina
                    </button>
                  </div>
                  {routineRequestSent && (
                    <p role="status" className="text-xs font-semibold text-emerald-300">
                      {routineRequestSent}
                    </p>
                  )}
                </form>

                {/* Tab A: Direct Chat & Voice Audio with Selected Coach */}
                {coachWindowTab === 'chat' && (
                  <CoachMessageThread
                    viewerRole="member"
                    coach={activeCoach}
                    memberId="current-user"
                    memberName={profile.name}
                    memberAvatar={profile.avatarUrl}
                    messages={directMessages}
                    onSendMessage={onSendDirectMessage}
                    isCloudConnected={Boolean(authUser)}
                    onConnectGoogle={onSignInGoogle}
                    notificationPermission={notificationPermission}
                    onRequestNotificationPermission={onRequestNotificationPermission}
                    onTestNotification={onTestNotification}
                  />
                )}

                {/* Tab A2: General Reception Chat (Dudas, cuotas, pases — NO rutinas) */}
                {coachWindowTab === 'recepcion' && (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-amber-950/30 border border-amber-400/35 px-4 py-3 text-xs text-amber-100">
                      <strong className="text-amber-300">Recepción FitnessDreams:</strong> escríbenos
                      aquí para dudas de cuotas, pases de cortesía, horarios o taquillas. Para rutinas usa la
                      pestaña de tu Coach.
                    </div>
                    <CoachMessageThread
                      viewerRole="member"
                      coach={RECEPTION_CHAT_PROFILE}
                      memberId="current-user"
                      memberName={profile.name}
                      memberAvatar={profile.avatarUrl}
                      messages={directMessages}
                      onSendMessage={onSendDirectMessage}
                      isCloudConnected={Boolean(authUser)}
                      onConnectGoogle={onSignInGoogle}
                      notificationPermission={notificationPermission}
                      onRequestNotificationPermission={onRequestNotificationPermission}
                      onTestNotification={onTestNotification}
                    />
                  </div>
                )}

                {/* Tab A3: Sensei Pepe (SIN EGO Jiu-Jitsu) & Coach Diego (Boxeo) Direct Chats */}
                {(coachWindowTab === 'coach-jiujitsu' || coachWindowTab === 'coach-boxeo') && (
                  <div className="space-y-3">
                    <div className="rounded-xl bg-red-950/35 border border-red-500/40 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        {coachWindowTab === 'coach-jiujitsu' && (
                          <img
                            src={SINEGO_LOGO_URL}
                            alt="Logo SIN EGO Jiu-Jitsu"
                            referrerPolicy="no-referrer"
                            className="w-10 h-10 rounded-full object-cover bg-white border border-red-500/60 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-red-300">
                            {coachWindowTab === 'coach-jiujitsu'
                              ? 'Sensei Pepe · SIN EGO Brazilian Jiu-Jitsu'
                              : 'Coach Diego Morales · FitnessDreams Boxeo'}
                          </p>
                          <p className="text-[11px] text-slate-300">
                            Aquí recibes la respuesta «OK, let&apos;s fight!!!» al reservar y los avisos de confirmación antes de clase.
                          </p>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const disc =
                            coachWindowTab === 'coach-jiujitsu' ? 'Jiu-Jitsu' : 'Boxeo';
                          void onSendDirectMessage({
                            coachId: coachWindowTab,
                            memberId: 'current-user',
                            senderRole: 'member',
                            senderName: profile.name,
                            senderAvatar: profile.avatarUrl,
                            kind: 'text',
                            text: buildStudentConfirmAttendanceReply(disc),
                            topicTag: 'Seguimiento',
                          });
                          showToast('¡Asistencia confirmada con tu monitor!');
                        }}
                        className="min-h-[40px] px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        Confirmo asistencia ✅
                      </button>
                    </div>
                    <CoachMessageThread
                      viewerRole="member"
                      coach={DISCIPLINE_COACH_PROFILES[coachWindowTab]}
                      memberId="current-user"
                      memberName={profile.name}
                      memberAvatar={profile.avatarUrl}
                      messages={directMessages}
                      onSendMessage={onSendDirectMessage}
                      isCloudConnected={Boolean(authUser)}
                      onConnectGoogle={onSignInGoogle}
                      notificationPermission={notificationPermission}
                      onRequestNotificationPermission={onRequestNotificationPermission}
                      onTestNotification={onTestNotification}
                    />
                  </div>
                )}

                {/* Tab B: All Routines Received */}
                {coachWindowTab === 'rutinas' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-slate-400">
                        Mostrando tus rutinas ({selectedCoachRoutines.length} de {activeCoach.name} ·{' '}
                        {coachRoutines.length} totales)
                      </p>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      {coachRoutines.map((routine) => {
                        const isExclusive = Boolean(
                          routine.targetMemberId && routine.targetMemberId !== 'all'
                        );
                        const cardioMachine = routine.cardioBlock
                          ? getMachineByCode(routine.cardioBlock.machineCode)
                          : undefined;

                        return (
                          <article
                            key={routine.id}
                            className={`rounded-2xl bg-[#06080D] border p-5 flex flex-col justify-between gap-4 ${
                              isExclusive ? 'border-[#00A8FF]/55' : 'border-white/10'
                            }`}
                          >
                            <div className="space-y-3">
                              <div className="flex items-start gap-3">
                                <img
                                  src={routine.coachAvatar}
                                  alt={`Coach ${routine.coachName}`}
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-14 rounded-xl object-cover object-top border border-[#00A8FF]/45 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs text-[#33C1FF] font-semibold">
                                    {routine.frequency} · {routine.sentAt}
                                  </p>
                                  <h4 className="text-lg font-bold text-white leading-tight mt-0.5">
                                    {routine.title}
                                  </h4>
                                  <p className="text-xs text-slate-400 mt-0.5 flex items-center gap-1.5">
                                    <UserCheck className="w-3.5 h-3.5 text-[#00A8FF]" />
                                    Coach {routine.coachName}
                                  </p>
                                </div>
                              </div>

                              <p className="text-xs text-slate-300 leading-relaxed">
                                “{routine.coachMessage}”
                              </p>

                              <div className="divide-y divide-white/8 border-t border-white/8 pt-2">
                                {routine.exercises.map((item, exIdx) => {
                                  const machine = getMachineByCode(item.machineCode);
                                  const equipLabel = normalizeEquipmentCategory(
                                    item.equipmentType ?? machine?.category ?? 'Máquinas Telju'
                                  );
                                  const isPyramid = item.repScheme === 'piramide';
                                  return (
                                    <div
                                      key={`${item.machineCode}-${exIdx}`}
                                      className="py-2 flex items-start justify-between gap-3 text-xs"
                                    >
                                      <div className="min-w-0">
                                        <p className="font-semibold text-white">
                                          {item.exerciseName ?? machine?.name ?? item.machineCode}
                                        </p>
                                        <p className="font-mono text-[11px] text-slate-400">
                                          {equipLabel} · {item.suggestedWeightKg > 0 ? `${item.suggestedWeightKg} kg · ` : ''}
                                          Desc. {item.restSeconds}s
                                        </p>
                                        {isPyramid && item.pyramidSets && item.pyramidSets.length > 0 && (
                                          <p className="font-mono text-[11px] text-[#33C1FF]">
                                            Pirámide: {formatPyramidSummary(item.pyramidSets)}
                                          </p>
                                        )}
                                      </div>
                                      <span className="font-mono tabular-nums text-white font-semibold shrink-0">
                                        {item.targetSets} × {item.targetReps}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>

                              {routine.cardioBlock && routine.cardioBlock.enabled && (
                                <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs">
                                  <span className="font-semibold text-emerald-300 flex items-center gap-1.5">
                                    <Activity className="w-3.5 h-3.5 shrink-0" />
                                    {cardioMachine?.name ?? routine.cardioBlock.machineName}
                                  </span>
                                  <span className="font-mono text-emerald-200 font-bold">
                                    {routine.cardioBlock.durationMin} min
                                  </span>
                                </div>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => {
                                onLoadCoachRoutine(routine);
                                setMode('libre');
                                showToast(`Rutina «${routine.title}» cargada en tu sesión.`);
                              }}
                              className="w-full min-h-[44px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                            >
                              <Play className="w-4 h-4 fill-current" />
                              Cargar rutina y entrenar
                            </button>
                          </article>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
