import React, { useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  BicepsFlexed,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Coffee,
  Disc3,
  Dumbbell,
  ExternalLink,
  FileText,
  Flame,
  Gift,
  Mail,
  Megaphone,
  MessageSquarePlus,
  Play,
  QrCode,
  Send,
  ShieldCheck,
  Sparkles,
  Square,
  Ticket,
  Trophy,
  UserPlus,
  Video,
  Zap,
} from 'lucide-react';
import {
  CAFE_CARTA_ABIERTA_IMG,
  CAFE_DISCO_CERRADO_IMG,
  CAFE_DOSIER_PDF_URL,
  CAFE_MENU,
  CHALLENGE_70KG_EVENT_IMG,
  CHALLENGE_PEDESTAL_IMG,
  COACH_TEAM,
} from '../data/seedData';
import type {
  ActiveExercise,
  CafeCategory,
  ChallengeAttempt,
  ClubAnnouncement,
  ClubAnnouncementCategory,
  ClubFriendProfile,
  CoachRoutine,
  GuestPass,
  GymBroMessage,
  MemberProfile,
  MemberSuggestion,
  MemberSuggestionCategory,
  MonthlyClubChallenge,
  PeerChallengeMode,
  PeerWorkoutChallenge,
  SharedWorkoutPost,
  StrengthLiftAttempt,
} from '../types/gym';
import {
  calculateFounderPrice,
  formatSecondsClock,
  getMancuernaChallengeTier,
  sortChallengeLeaderboard,
  sortStrengthLeaderboard,
} from '../utils/gymLogic';
import {
  getDisplayAlias,
  isNewDumbbellChallengeLeader,
  isNewStrengthLiftLeader,
} from '../utils/memberExperience';
import {
  MAX_MONTHLY_GUEST_PASSES,
  REFERRAL_CONVERSION_POINTS,
  buildGuestPassQrPayload,
  countGuestPassesInMonth,
  getGuestPassMonthKey,
  normalizeGuestPassStatus,
  validateGuestPassRequest,
} from '../utils/guestPassLogic';
import { CommunitySocialPanel } from './CommunitySocialPanel';
import { RealQrCode } from './RealQrCode';

interface ClubViewProps {
  profile: MemberProfile;
  leaderboard: ChallengeAttempt[];
  onLogChallengeAttempt: (weightKg: number, durationSec: number, judgeCoachName: string) => void;
  strengthLeaderboard: StrengthLiftAttempt[];
  onLogStrengthLift: (
    exercise: 'press-banca' | 'sentadilla',
    weightKg: number,
    reps: number,
    judgeCoachName: string
  ) => void;
  onNewClubLeaderAlert?: (title: string, body: string) => void;
  monthlyChallenges: MonthlyClubChallenge[];
  onToggleJoinMonthlyChallenge: (challengeId: string) => void;
  guestPasses: GuestPass[];
  onCreateGuestPass: (input: {
    guestName: string;
    guestEmail: string;
  }) => Promise<{ sentToReception: boolean; savedToCloud?: boolean; pass?: GuestPass } | void> | void;
  friends: ClubFriendProfile[];
  peerChallenges: PeerWorkoutChallenge[];
  gymBroMessages: GymBroMessage[];
  sharedWorkouts: SharedWorkoutPost[];
  activeWorkoutTitle: string;
  activeExercises: ActiveExercise[];
  coachRoutines: CoachRoutine[];
  onFriendAction: (friendId: string, action: 'send-request' | 'accept' | 'remove') => void;
  onAddGymBroByQr: (memberCode: string, alias: string) => { ok: boolean; message: string };
  onCreatePeerChallenge: (payload: {
    opponentId: string;
    opponentCode?: string;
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
  }) => void;
  onPeerChallengeAction: (challengeId: string, action: 'accept' | 'complete' | 'decline') => void;
  onSendGymBroMessage: (msg: Omit<GymBroMessage, 'id' | 'timestampLabel'>) => void;
  onShareWorkout: (payload: {
    workoutTitle: string;
    summary: string;
    machineCodes: string[];
    sharedWithLabel: string;
  }) => void;
  onToggleCheerSharedWorkout: (postId: string) => void;
  onLoadSharedWorkout: (post: SharedWorkoutPost) => void;
  clubAnnouncements: ClubAnnouncement[];
  memberSuggestions: MemberSuggestion[];
  authUid?: string | null;
  onSubmitSuggestion: (input: {
    category: MemberSuggestionCategory;
    message: string;
    anonymous: boolean;
  }) => Promise<void> | void;
}

const CAFE_CATEGORIES: ('Todas' | CafeCategory)[] = [
  'Todas',
  'Plancha & Sandwichera Fit',
  'Vitrina Fría & Bowls',
  'Café, Matcha & Batidos',
  'Dulces Fit de Vitrina',
];

const SUGGESTION_CATEGORIES: MemberSuggestionCategory[] = [
  'Sala y Máquinas',
  'Clases',
  'Música / DJs',
  'Fit Café',
  'General',
];

const CARTA_PAGES = [
  {
    pageNumber: 1,
    title: 'Portada · Disco Olímpico 20 kg',
    subtitle: 'Carta física oficial FitnessDreams Benidorm',
    type: 'cover' as const,
  },
  {
    pageNumber: 2,
    title: 'Página 1 · Plancha Fit & Vitrina Fría',
    subtitle: 'Paninis en 3 min, bowls proteicos y opciones saludables',
    type: 'food' as const,
  },
  {
    pageNumber: 3,
    title: 'Página 2 · Café, Matcha, Batidos & Dulces',
    subtitle: 'Barra líquida pre/post entreno con descuento de socio',
    type: 'drinks' as const,
  },
];

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? parts[0]?.[1] ?? '')).toUpperCase();
}

const MemberAvatarBadge: React.FC<{
  name: string;
  avatarUrl?: string;
  highlight?: boolean;
}> = ({ name, avatarUrl, highlight }) => {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name}
        referrerPolicy="no-referrer"
        className={`w-10 h-10 rounded-xl object-cover object-top shrink-0 border ${
          highlight ? 'border-[#00A8FF]' : 'border-white/15'
        }`}
      />
    );
  }
  return (
    <div
      className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold font-mono shrink-0 border ${
        highlight
          ? 'bg-[#00A8FF]/20 border-[#00A8FF] text-[#33C1FF]'
          : 'bg-[#131B28] border-white/10 text-slate-300'
      }`}
    >
      {getInitials(name)}
    </div>
  );
};

export const ClubView: React.FC<ClubViewProps> = ({
  profile,
  leaderboard,
  onLogChallengeAttempt,
  strengthLeaderboard,
  onLogStrengthLift,
  onNewClubLeaderAlert,
  monthlyChallenges,
  onToggleJoinMonthlyChallenge,
  guestPasses,
  onCreateGuestPass,
  friends,
  peerChallenges,
  gymBroMessages,
  sharedWorkouts,
  activeWorkoutTitle,
  activeExercises,
  coachRoutines,
  onFriendAction,
  onAddGymBroByQr,
  onCreatePeerChallenge,
  onPeerChallengeAction,
  onSendGymBroMessage,
  onShareWorkout,
  onToggleCheerSharedWorkout,
  onLoadSharedWorkout,
  clubAnnouncements,
  memberSuggestions,
  authUid,
  onSubmitSuggestion,
}) => {
  const myAlias = getDisplayAlias(profile.alias, profile.name);
  const [subtab, setSubtab] = useState<'challenge' | 'amigos' | 'fundador' | 'cafeteria' | 'tablon'>(
    'challenge'
  );
  const [challengeKind, setChallengeKind] = useState<'mancuerna' | 'press-banca' | 'sentadilla'>(
    'mancuerna'
  );
  const pendingSocialCount =
    friends.filter((f) => f.status === 'solicitud-recibida').length +
    peerChallenges.filter((c) => c.direction === 'recibido' && c.status === 'pendiente').length;

  // Coach Judge Verification state (required for official records!)
  const [judgeCoachName, setJudgeCoachName] = useState<string>(COACH_TEAM[0].name);
  const [judgeVerified, setJudgeVerified] = useState<boolean>(false);
  const [newLeaderBanner, setNewLeaderBanner] = useState<string | null>(null);

  // Challenge de la Mancuerna 70 kg (string drafts prevent mobile backspace-to-0 & stepMismatch bugs)
  const [challengeWeightInput, setChallengeWeightInput] = useState<string>('70');
  const [challengeSecondsInput, setChallengeSecondsInput] = useState<string>('20');
  const [stopwatchRunning, setStopwatchRunning] = useState(false);
  const [challengeSavedMsg, setChallengeSavedMsg] = useState<string | null>(null);

  // Press Banca & Sentadilla
  const [liftWeightInput, setLiftWeightInput] = useState<string>('110');
  const [liftRepsInput, setLiftRepsInput] = useState<string>('1');
  const [liftSavedMsg, setLiftSavedMsg] = useState<string | null>(null);

  const parseDraftNumber = (raw: string): number => {
    const normalized = raw.replace(',', '.').trim();
    if (!normalized) return 0;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  };

  const challengeWeight = parseDraftNumber(challengeWeightInput);
  const challengeSeconds = Math.max(0, Math.round(parseDraftNumber(challengeSecondsInput)));
  const liftWeight = parseDraftNumber(liftWeightInput);
  const liftReps = Math.max(0, Math.round(parseDraftNumber(liftRepsInput)));

  // Courtesy guest pass (Pase Cortesía)
  const [guestName, setGuestName] = useState('');
  const [guestEmail, setGuestEmail] = useState('');
  const [isSendingGuest, setIsSendingGuest] = useState(false);
  const [guestError, setGuestError] = useState<string | null>(null);
  const [guestSuccess, setGuestSuccess] = useState<string | null>(null);

  // Fit Café Digital Page-Flip State
  const [cartaPageIdx, setCartaPageIdx] = useState<number>(0);
  const [cafeCategory, setCafeCategory] = useState<'Todas' | CafeCategory>('Todas');
  const [cafeTicket, setCafeTicket] = useState<{
    itemName: string;
    price: number;
    code: string;
  } | null>(null);

  // Tablón & Buzón State
  const [boardFilter, setBoardFilter] = useState<'todos' | ClubAnnouncementCategory>('todos');
  const [suggestionCategory, setSuggestionCategory] =
    useState<MemberSuggestionCategory>('Sala y Máquinas');
  const [suggestionText, setSuggestionText] = useState('');
  const [suggestionAnonymous, setSuggestionAnonymous] = useState(false);
  const [suggestionNotice, setSuggestionNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!stopwatchRunning) return;
    const id = window.setInterval(() => {
      setChallengeSecondsInput((s) => String((parseInt(s, 10) || 0) + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [stopwatchRunning]);

  useEffect(() => {
    if (challengeKind === 'press-banca') {
      setLiftWeightInput('110');
      setLiftRepsInput('1');
    } else if (challengeKind === 'sentadilla') {
      setLiftWeightInput('150');
      setLiftRepsInput('1');
    }
    setLiftSavedMsg(null);
  }, [challengeKind]);

  const sortedMancuerna = useMemo(() => sortChallengeLeaderboard(leaderboard), [leaderboard]);
  const sortedPressBanca = useMemo(
    () =>
      sortStrengthLeaderboard(
        strengthLeaderboard.filter((entry) => entry.exercise === 'press-banca')
      ),
    [strengthLeaderboard]
  );
  const sortedSentadilla = useMemo(
    () =>
      sortStrengthLeaderboard(
        strengthLeaderboard.filter((entry) => entry.exercise === 'sentadilla')
      ),
    [strengthLeaderboard]
  );

  const currentUserBest = useMemo(() => {
    const mine = sortedMancuerna.find((entry) => entry.isCurrentUser);
    return mine ?? sortedMancuerna[0];
  }, [sortedMancuerna]);

  const userTier = getMancuernaChallengeTier(
    currentUserBest?.weightKg ?? 50,
    currentUserBest?.durationSec ?? 0
  );
  const previewTier = getMancuernaChallengeTier(challengeWeight, challengeSeconds);
  const remainingGuestPasses = Math.max(0, 2 - guestPasses.length);

  const filteredCafeItems = useMemo(() => {
    if (cafeCategory === 'Todas') return CAFE_MENU;
    return CAFE_MENU.filter((item) => item.category === cafeCategory);
  }, [cafeCategory]);

  const filteredAnnouncements = useMemo(() => {
    const active = clubAnnouncements.filter((a) => a.active !== false);
    if (boardFilter === 'todos') return active;
    return active.filter((a) => a.category === boardFilter);
  }, [clubAnnouncements, boardFilter]);

  // Privacy: member ONLY sees their own submitted suggestions & club replies (never other members')
  const myOwnSuggestions = useMemo(() => {
    const aliasLower = myAlias.toLowerCase();
    return memberSuggestions.filter((s) => {
      if (authUid && s.authorUid && s.authorUid === authUid) return true;
      if (profile.memberId && s.authorUid && s.authorUid === profile.memberId) return true;
      if (!s.anonymous && s.authorAlias.toLowerCase() === aliasLower) return true;
      return false;
    });
  }, [authUid, memberSuggestions, myAlias, profile.memberId]);

  const handleSaveChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    if (!judgeVerified) {
      setChallengeSavedMsg(
        'Para registrar una marca oficial debe verificarla presencialmente el Coach juez (marca la casilla).'
      );
      return;
    }
    if (challengeWeight < 4 || challengeSeconds < 5) {
      setChallengeSavedMsg('Introduce al menos 4 kg y 5 segundos para registrar una marca válida.');
      return;
    }
    const beatsLeader = isNewDumbbellChallengeLeader(leaderboard, {
      weightKg: challengeWeight,
      durationSec: challengeSeconds,
    });
    setStopwatchRunning(false);
    onLogChallengeAttempt(challengeWeight, challengeSeconds, judgeCoachName);
    setJudgeVerified(false);

    if (beatsLeader) {
      const msg = `¡NUEVO #1 DEL CLUB! @${myAlias} lidera Mancuerna 70 kg (${challengeWeight} kg × ${challengeSeconds}s · Juez: Coach ${judgeCoachName}). Aviso enviado a los socios.`;
      setNewLeaderBanner(msg);
      onNewClubLeaderAlert?.(
        '¡Nuevo #1 en Challenge Mancuerna!',
        `@${myAlias} marca ${challengeWeight} kg × ${challengeSeconds}s verificado por Coach ${judgeCoachName}.`
      );
    }

    setChallengeSavedMsg(
      `Marca oficial registrada (${challengeWeight} kg × ${challengeSeconds}s) · Verificada por Coach ${judgeCoachName}.`
    );
    window.setTimeout(() => setChallengeSavedMsg(null), 4000);
  };

  const handleSaveStrengthLift = (e: React.FormEvent) => {
    e.preventDefault();
    if (challengeKind === 'mancuerna') return;
    if (!judgeVerified) {
      setLiftSavedMsg(
        'Selecciona el Coach juez y confirma que ha verificado el peso y ejecución oficial.'
      );
      return;
    }
    if (liftWeight < 20 || liftReps < 1) {
      setLiftSavedMsg('Introduce al menos 20 kg y 1 repetición válida.');
      return;
    }
    const label = challengeKind === 'press-banca' ? 'Press Banca' : 'Sentadilla';
    const beatsLeader = isNewStrengthLiftLeader(strengthLeaderboard, {
      exercise: challengeKind,
      weightKg: liftWeight,
      reps: liftReps,
    });
    onLogStrengthLift(challengeKind, liftWeight, liftReps, judgeCoachName);
    setJudgeVerified(false);

    if (beatsLeader) {
      const msg = `¡NUEVO #1 DEL CLUB! @${myAlias} lidera ${label} con ${liftWeight} kg × ${liftReps} rep (Juez: Coach ${judgeCoachName}). Aviso enviado a los socios.`;
      setNewLeaderBanner(msg);
      onNewClubLeaderAlert?.(
        `¡Nuevo #1 en ${label}!`,
        `@${myAlias} levanta ${liftWeight} kg × ${liftReps} rep verificado por Coach ${judgeCoachName}.`
      );
    }

    setLiftSavedMsg(
      `Marca oficial de ${label} guardada: ${liftWeight} kg × ${liftReps} rep (Juez: Coach ${judgeCoachName}).`
    );
    window.setTimeout(() => setLiftSavedMsg(null), 4000);
  };

  const currentMonthKey = getGuestPassMonthKey();
  const usedPassesThisMonth = countGuestPassesInMonth(guestPasses, currentMonthKey);
  const remainingPassesThisMonth = Math.max(0, MAX_MONTHLY_GUEST_PASSES - usedPassesThisMonth);

  const handleCreateGuest = async (e: React.FormEvent) => {
    e.preventDefault();
    setGuestSuccess(null);
    const validation = validateGuestPassRequest({
      guestName,
      guestEmail,
      existingPasses: guestPasses,
      monthKey: currentMonthKey,
      maxPerMonth: MAX_MONTHLY_GUEST_PASSES,
    });
    if (!validation.ok || !validation.cleanGuestName || !validation.cleanGuestEmail) {
      setGuestError(validation.error || 'Revisa el nombre y correo electrónico del invitado.');
      return;
    }
    setGuestError(null);
    setIsSendingGuest(true);
    try {
      await onCreateGuestPass({
        guestName: validation.cleanGuestName,
        guestEmail: validation.cleanGuestEmail,
      });
      setGuestName('');
      setGuestEmail('');
      setGuestSuccess(
        `¡Invitación enviada! Recepción te ha respondido automáticamente en el chat y ya tiene listo el QR de 1 uso para ${validation.cleanGuestEmail}. Si ${validation.cleanGuestName} se hace socio, sumarás +${REFERRAL_CONVERSION_POINTS} pts en tu panel de Puntos.`
      );
      window.setTimeout(() => setGuestSuccess(null), 9000);
    } finally {
      setIsSendingGuest(false);
    }
  };

  const handleOrderCafe = (itemName: string, standardPrice: number) => {
    const { finalPrice } = calculateFounderPrice(standardPrice, profile.founderDiscountCafePct);
    const code = `CAF-${Math.floor(100 + Math.random() * 899)}`;
    setCafeTicket({ itemName, price: finalPrice, code });
  };

  const handleSendSuggestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!suggestionText.trim()) {
      setSuggestionNotice('Escribe tu sugerencia antes de enviarla.');
      return;
    }
    await onSubmitSuggestion({
      category: suggestionCategory,
      message: suggestionText.trim(),
      anonymous: suggestionAnonymous,
    });
    setSuggestionText('');
    setSuggestionNotice('¡Gracias! Tu sugerencia ha llegado al equipo de FitnessDreams.');
    window.setTimeout(() => setSuggestionNotice(null), 4000);
  };

  const activeStrengthBoard =
    challengeKind === 'press-banca' ? sortedPressBanca : sortedSentadilla;

  const activeCartaPage = CARTA_PAGES[cartaPageIdx];

  return (
    <div className="space-y-6">
      {/* Header & Club 5 Subtabs */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-[#33C1FF]">
            Comunidad FitnessDreams · Tu alias público: @{myAlias}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.01em] text-white mt-1">
            Club FitnessDreams
          </h1>
        </div>

        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0D121B] border border-white/10 self-start"
          role="tablist"
          aria-label="Secciones del club"
        >
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'challenge'}
            onClick={() => setSubtab('challenge')}
            className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subtab === 'challenge'
                ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Trophy className="w-3.5 h-3.5 shrink-0" />
            <span>Challenger</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'amigos'}
            onClick={() => setSubtab('amigos')}
            className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subtab === 'amigos'
                ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <BicepsFlexed className="w-3.5 h-3.5 shrink-0" />
            <span>Gym Bro{pendingSocialCount > 0 ? ` (${pendingSocialCount})` : ''}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'fundador'}
            onClick={() => setSubtab('fundador')}
            className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subtab === 'fundador'
                ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Gift className="w-3.5 h-3.5 shrink-0" />
            <span>Pase Cortesía</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'cafeteria'}
            onClick={() => setSubtab('cafeteria')}
            className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subtab === 'cafeteria'
                ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5 shrink-0" />
            <span>Fit Café</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={subtab === 'tablon'}
            onClick={() => setSubtab('tablon')}
            className={`min-h-[40px] px-3 py-2 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              subtab === 'tablon'
                ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Flame className="w-3.5 h-3.5 shrink-0" />
            <span>Tablón &amp; Buzón</span>
          </button>
        </div>
      </div>

      {/* Club-Wide #1 Leader Alert Banner */}
      {newLeaderBanner && (
        <div
          role="status"
          className="rounded-2xl bg-[#00A8FF]/18 border border-[#00A8FF] px-5 py-3.5 flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-3">
            <BellRing className="w-5 h-5 text-[#33C1FF] shrink-0" />
            <p className="text-sm font-bold text-white">{newLeaderBanner}</p>
          </div>
          <button
            type="button"
            onClick={() => setNewLeaderBanner(null)}
            className="text-xs font-semibold text-slate-300 hover:text-white cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 1: CHALLENGER & RANKINGS (Aliases + Coach Judge + #1 Alert)    */}
      {/* ===================================================================== */}
      {subtab === 'challenge' && (
        <div className="space-y-6">
          <div
            className="grid grid-cols-1 sm:grid-cols-3 gap-3"
            role="tablist"
            aria-label="Modalidad de desafío"
          >
            <button
              type="button"
              role="tab"
              aria-selected={challengeKind === 'mancuerna'}
              onClick={() => setChallengeKind('mancuerna')}
              className={`min-h-[56px] rounded-2xl px-4 py-3 text-left border flex items-center justify-between gap-3 cursor-pointer ${
                challengeKind === 'mancuerna'
                  ? 'bg-[#00A8FF]/15 border-[#00A8FF] text-white'
                  : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <div>
                <p className="text-xs text-[#33C1FF] font-semibold">Reto Pedestal</p>
                <p className="text-base font-bold">Mancuerna 70 kg</p>
              </div>
              <Trophy className="w-5 h-5 text-[#00A8FF] shrink-0" />
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={challengeKind === 'press-banca'}
              onClick={() => setChallengeKind('press-banca')}
              className={`min-h-[56px] rounded-2xl px-4 py-3 text-left border flex items-center justify-between gap-3 cursor-pointer ${
                challengeKind === 'press-banca'
                  ? 'bg-[#00A8FF]/15 border-[#00A8FF] text-white'
                  : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <div>
                <p className="text-xs text-[#33C1FF] font-semibold">Telju 4SHO073/0</p>
                <p className="text-base font-bold">Ranking Press Banca</p>
              </div>
              <Dumbbell className="w-5 h-5 text-[#00A8FF] shrink-0" />
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={challengeKind === 'sentadilla'}
              onClick={() => setChallengeKind('sentadilla')}
              className={`min-h-[56px] rounded-2xl px-4 py-3 text-left border flex items-center justify-between gap-3 cursor-pointer ${
                challengeKind === 'sentadilla'
                  ? 'bg-[#00A8FF]/15 border-[#00A8FF] text-white'
                  : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25'
              }`}
            >
              <div>
                <p className="text-xs text-[#33C1FF] font-semibold">Rack / 4SHO004/0</p>
                <p className="text-base font-bold">Ranking Sentadilla</p>
              </div>
              <Flame className="w-5 h-5 text-[#00A8FF] shrink-0" />
            </button>
          </div>

          {challengeKind === 'mancuerna' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-6 space-y-6">
                <div className="rounded-2xl bg-[#0D121B] border border-white/10 overflow-hidden">
                  <div className="grid grid-cols-2 gap-0.5 bg-[#06080D]">
                    <img
                      src={CHALLENGE_PEDESTAL_IMG}
                      alt="Pedestal Mancuerna del Desafío"
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                    <img
                      src={CHALLENGE_70KG_EVENT_IMG}
                      alt="Evento Reto 70 kg"
                      referrerPolicy="no-referrer"
                      className="w-full h-44 object-cover"
                    />
                  </div>
                  <div className="p-5 space-y-3">
                    <h2 className="text-2xl font-bold text-white">Challenge Mancuerna 70 kg</h2>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      Toda marca oficial debe registrarse con un{' '}
                      <strong className="text-white">Coach como juez</strong> para validar peso y
                      tiempo. Si consigues el <strong className="text-[#33C1FF]">puesto #1</strong>,
                      se envía un aviso a todos los socios del club.
                    </p>
                    <div className="grid grid-cols-3 gap-3 pt-2 border-t border-white/8 text-xs">
                      <div>
                        <p className="text-slate-400">Tu nivel</p>
                        <p className="font-bold text-[#33C1FF]">{userTier.tierName}</p>
                      </div>
                      <div>
                        <p className="text-slate-400">Tu puntuación</p>
                        <p className="font-mono font-bold text-white">{userTier.score} pts</p>
                      </div>
                      <div>
                        <p className="text-slate-400">Tu alias</p>
                        <p className="font-bold text-white">@{myAlias}</p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Official Attempt Form WITH Required Coach Judge */}
                <form
                  onSubmit={handleSaveChallenge}
                  className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-white">Registrar marca oficial</h3>
                    <span className="text-xs font-mono text-[#33C1FF]">
                      {previewTier.score} pts
                    </span>
                  </div>

                  {challengeSavedMsg && (
                    <div
                      role="status"
                      className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3.5 py-2.5 text-xs text-white"
                    >
                      {challengeSavedMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="challenge-weight" className="block text-xs text-slate-400 mb-1">
                        Peso mancuerna (kg)
                      </label>
                      <input
                        id="challenge-weight"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="70"
                        value={challengeWeightInput}
                        onChange={(e) =>
                          setChallengeWeightInput(e.target.value.replace(/[^0-9.,]/g, ''))
                        }
                        className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="challenge-seconds" className="block text-xs text-slate-400 mb-1">
                        Tiempo sostenido (s)
                      </label>
                      <div className="flex gap-2">
                        <input
                          id="challenge-seconds"
                          type="text"
                          inputMode="numeric"
                          autoComplete="off"
                          placeholder="20"
                          value={challengeSecondsInput}
                          onChange={(e) =>
                            setChallengeSecondsInput(e.target.value.replace(/[^0-9]/g, ''))
                          }
                          className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!stopwatchRunning) {
                              setChallengeSecondsInput('0');
                              setStopwatchRunning(true);
                            } else {
                              setStopwatchRunning(false);
                            }
                          }}
                          className={`min-h-[44px] px-3 rounded-xl text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0 ${
                            stopwatchRunning
                              ? 'bg-rose-600 text-white'
                              : 'bg-[#131B28] border border-white/12 text-white'
                          }`}
                        >
                          {stopwatchRunning ? (
                            <>
                              <Square className="w-3.5 h-3.5 fill-current" />
                              {formatSecondsClock(challengeSeconds)}
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 fill-current" />
                              Crono
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Coach Judge Verification Block */}
                  <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/30 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="judge-coach-mancuerna" className="text-xs font-bold text-[#33C1FF] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Coach Juez verificador (obligatorio)
                      </label>
                      <select
                        id="judge-coach-mancuerna"
                        value={judgeCoachName}
                        onChange={(e) => setJudgeCoachName(e.target.value)}
                        className="min-h-[34px] rounded-lg bg-[#0D121B] border border-white/12 px-2.5 text-xs text-white"
                      >
                        {COACH_TEAM.map((c) => (
                          <option key={c.id} value={c.name}>
                            Coach {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={judgeVerified}
                        onChange={(e) => setJudgeVerified(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#00A8FF]"
                      />
                      <span>
                        Confirmado presencialmente por <strong className="text-white">Coach {judgeCoachName}</strong> (peso y tiempo oficiales).
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" />
                    Guardar marca oficial
                  </button>
                </form>
              </div>

              {/* Mancuerna Leaderboard using Aliases */}
              <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-xl font-bold text-white">Ranking Mancuerna 70 kg</h2>
                    <p className="text-xs text-slate-400">Mostrando alias de socios y juez</p>
                  </div>
                  <Trophy className="w-5 h-5 text-[#00A8FF]" />
                </div>

                <div className="divide-y divide-white/8">
                  {sortedMancuerna.map((entry, idx) => {
                    const tier = getMancuernaChallengeTier(entry.weightKg, entry.durationSec);
                    const alias = entry.isCurrentUser
                      ? myAlias
                      : getDisplayAlias(entry.memberAlias, entry.memberName);
                    return (
                      <div
                        key={entry.id}
                        className={`py-3 px-3 -mx-3 rounded-xl flex items-center justify-between gap-3 ${
                          entry.isCurrentUser ? 'bg-[#00A8FF]/10 border border-[#00A8FF]/25' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 text-center font-mono font-bold text-sm shrink-0 ${
                              idx === 0 ? 'text-[#33C1FF]' : 'text-slate-400'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <MemberAvatarBadge
                            name={alias}
                            avatarUrl={entry.isCurrentUser ? profile.avatarUrl : entry.avatarUrl}
                            highlight={Boolean(entry.isCurrentUser)}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              @{alias}
                              {entry.isCurrentUser ? ' (Tú)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {tier.tierName}
                              {entry.verifiedByCoach ? ` · Juez: ${entry.verifiedByCoach}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-sm font-bold font-mono text-[#33C1FF]">
                            {tier.score} pts
                          </p>
                          <p className="text-xs font-mono text-slate-400">
                            {entry.weightKg} kg × {entry.durationSec}s
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5">
                <form
                  onSubmit={handleSaveStrengthLift}
                  className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4"
                >
                  <h2 className="text-xl font-bold text-white">
                    Registrar {challengeKind === 'press-banca' ? 'Press Banca' : 'Sentadilla'}
                  </h2>

                  {liftSavedMsg && (
                    <div
                      role="status"
                      className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3.5 py-2.5 text-xs text-white"
                    >
                      {liftSavedMsg}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3.5">
                    <div>
                      <label htmlFor="strength-weight-kg" className="block text-xs text-slate-400 mb-1">
                        Peso (kg)
                      </label>
                      <input
                        id="strength-weight-kg"
                        type="text"
                        inputMode="decimal"
                        autoComplete="off"
                        placeholder="110"
                        value={liftWeightInput}
                        onChange={(e) =>
                          setLiftWeightInput(e.target.value.replace(/[^0-9.,]/g, ''))
                        }
                        className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                      />
                    </div>
                    <div>
                      <label htmlFor="strength-reps" className="block text-xs text-slate-400 mb-1">
                        Reps válidas
                      </label>
                      <input
                        id="strength-reps"
                        type="text"
                        inputMode="numeric"
                        autoComplete="off"
                        placeholder="1"
                        value={liftRepsInput}
                        onChange={(e) => setLiftRepsInput(e.target.value.replace(/[^0-9]/g, ''))}
                        className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                      />
                    </div>
                  </div>

                  {/* Coach Judge Verification */}
                  <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/30 p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <label htmlFor="judge-coach-lift" className="text-xs font-bold text-[#33C1FF] flex items-center gap-1.5">
                        <ShieldCheck className="w-4 h-4" />
                        Coach Juez
                      </label>
                      <select
                        id="judge-coach-lift"
                        value={judgeCoachName}
                        onChange={(e) => setJudgeCoachName(e.target.value)}
                        className="min-h-[34px] rounded-lg bg-[#0D121B] border border-white/12 px-2.5 text-xs text-white"
                      >
                        {COACH_TEAM.map((c) => (
                          <option key={c.id} value={c.name}>
                            Coach {c.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <label className="flex items-start gap-2 text-xs text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={judgeVerified}
                        onChange={(e) => setJudgeVerified(e.target.checked)}
                        className="mt-0.5 w-4 h-4 accent-[#00A8FF]"
                      />
                      <span>
                        Verificado presencialmente por <strong className="text-white">Coach {judgeCoachName}</strong>.
                      </span>
                    </label>
                  </div>

                  <button
                    type="submit"
                    className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Trophy className="w-4 h-4" />
                    Subir marca oficial
                  </button>
                </form>
              </div>

              <div className="lg:col-span-7 rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
                <h2 className="text-xl font-bold text-white">
                  {challengeKind === 'press-banca' ? 'Top Press Banca' : 'Top Sentadilla'}
                </h2>
                <div className="divide-y divide-white/8">
                  {activeStrengthBoard.map((entry, idx) => {
                    const alias = entry.isCurrentUser
                      ? myAlias
                      : getDisplayAlias(entry.memberAlias, entry.memberName);
                    return (
                      <div
                        key={entry.id}
                        className={`py-3 px-3 -mx-3 rounded-xl flex items-center justify-between gap-3 ${
                          entry.isCurrentUser ? 'bg-[#00A8FF]/10 border border-[#00A8FF]/25' : ''
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-7 text-center font-mono font-bold text-sm ${
                              idx === 0 ? 'text-[#33C1FF]' : 'text-slate-400'
                            }`}
                          >
                            #{idx + 1}
                          </span>
                          <MemberAvatarBadge
                            name={alias}
                            avatarUrl={entry.isCurrentUser ? profile.avatarUrl : entry.avatarUrl}
                            highlight={Boolean(entry.isCurrentUser)}
                          />
                          <div className="min-w-0">
                            <p className="text-sm font-bold text-white truncate">
                              @{alias}
                              {entry.isCurrentUser ? ' (Tú)' : ''}
                            </p>
                            <p className="text-[11px] text-slate-400 truncate">
                              {entry.dateLabel}
                              {entry.verifiedByCoach ? ` · Juez: ${entry.verifiedByCoach}` : ''}
                            </p>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="text-base font-bold font-mono text-[#33C1FF]">
                            {entry.weightKg} kg
                          </p>
                          <p className="text-xs font-mono text-slate-400">
                            {entry.reps} {entry.reps === 1 ? 'rep' : 'reps'}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Monthly Club Challenges */}
          {monthlyChallenges.some((c) => c.active) && (
            <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
              <h2 className="text-xl font-bold text-white">Retos del Mes Activos</h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {monthlyChallenges
                  .filter((c) => c.active)
                  .map((item) => (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#06080D] border border-white/10 p-4 flex flex-col justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <p className="text-[11px] text-slate-400">
                          {item.category} · Hasta {item.endDateLabel}
                        </p>
                        <h3 className="text-sm font-bold text-white">{item.title}</h3>
                        <p className="text-xs text-slate-300">{item.targetDescription}</p>
                        <p className="text-xs font-semibold text-[#33C1FF]">Premio: {item.prize}</p>
                      </div>
                      <div className="pt-2 border-t border-white/8 flex items-center justify-between">
                        <span className="text-xs font-mono text-slate-400">
                          {item.participantsCount} socios
                        </span>
                        <button
                          type="button"
                          onClick={() => onToggleJoinMonthlyChallenge(item.id)}
                          className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer ${
                            item.joinedByUser
                              ? 'bg-[#00A8FF]/20 text-[#33C1FF] border border-[#00A8FF]/45'
                              : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]'
                          }`}
                        >
                          {item.joinedByUser ? 'Inscrito ✓' : 'Apuntarme'}
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 2: GYM BRO HUB (QR + Challenges + Exercise Ranking + Audio Chat)*/}
      {/* ===================================================================== */}
      {subtab === 'amigos' && (
        <CommunitySocialPanel
          profile={profile}
          friends={friends}
          peerChallenges={peerChallenges}
          gymBroMessages={gymBroMessages}
          sharedWorkouts={sharedWorkouts}
          activeWorkoutTitle={activeWorkoutTitle}
          activeExercises={activeExercises}
          coachRoutines={coachRoutines}
          onFriendAction={onFriendAction}
          onAddGymBroByQr={onAddGymBroByQr}
          onCreatePeerChallenge={onCreatePeerChallenge}
          onPeerChallengeAction={onPeerChallengeAction}
          onSendGymBroMessage={onSendGymBroMessage}
          onShareWorkout={onShareWorkout}
          onToggleCheerSharedWorkout={onToggleCheerSharedWorkout}
          onLoadSharedWorkout={onLoadSharedWorkout}
        />
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 3: PASE CORTESÍA · QR 1 USO POR EMAIL + PUNTOS REFERIDO        */}
      {/* ===================================================================== */}
      {subtab === 'fundador' && (
        <div className="max-w-3xl mx-auto rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-6 space-y-5">
          <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-white/8">
            <div className="space-y-1">
              <p className="text-xs font-bold uppercase tracking-wider text-[#33C1FF]">
                Invitaciones Mensuales · QR de 1 Solo Uso · Puntos Referido
              </p>
              <h2 className="text-2xl font-bold text-white">Pase Cortesía</h2>
              <p className="text-sm text-slate-300 leading-relaxed">
                Dispones de <strong className="text-white">2 invitaciones gratuitas al mes</strong>{' '}
                para traer a un amigo 1 día gratis. Te quedan{' '}
                <strong className="text-[#33C1FF] font-mono">
                  {remainingPassesThisMonth} de {MAX_MONTHLY_GUEST_PASSES}
                </strong>{' '}
                este mes.
              </p>
            </div>
            <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/30 px-4 py-2.5 text-center shrink-0">
              <p className="text-[10px] uppercase tracking-wider text-slate-400">Disponibles</p>
              <p className="text-2xl font-mono font-black text-[#33C1FF]">
                {remainingPassesThisMonth}/{MAX_MONTHLY_GUEST_PASSES}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl bg-[#06080D] border border-white/10 p-3.5 flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
              <Mail className="w-4 h-4 text-[#33C1FF] shrink-0 mt-0.5" />
              <p>
                Escribe el <strong className="text-white">nombre completo</strong> y el{' '}
                <strong className="text-white">correo electrónico</strong> de tu invitado. Recepción te responderá al instante en el chat y enviará un{' '}
                <strong className="text-white">QR válido para 1 única entrada</strong> al correo de tu invitado.
              </p>
            </div>
            <div className="rounded-xl bg-amber-950/25 border border-amber-400/35 p-3.5 flex items-start gap-2.5 text-xs text-amber-100 leading-relaxed">
              <Gift className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <p>
                <strong className="text-amber-200">
                  +{REFERRAL_CONVERSION_POINTS} puntos canjeables:
                </strong>{' '}
                si tu invitado acaba haciéndose socio del club, recibirás automáticamente{' '}
                <strong className="text-white">+{REFERRAL_CONVERSION_POINTS} pts</strong> en tu panel de Puntos para canjear por productos del gym y Fit Café.
              </p>
            </div>
          </div>

          <form onSubmit={(e) => void handleCreateGuest(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                placeholder="Nombre completo (ej. María López García)"
                aria-label="Nombre completo del invitado"
                value={guestName}
                onChange={(e) => setGuestName(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
              />
              <input
                type="email"
                placeholder="Correo electrónico del invitado"
                aria-label="Correo electrónico del invitado"
                value={guestEmail}
                onChange={(e) => setGuestEmail(e.target.value)}
                className="w-full min-h-[46px] rounded-xl bg-[#06080D] border border-white/15 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
              />
            </div>

            <button
              type="submit"
              disabled={remainingPassesThisMonth <= 0 || isSendingGuest}
              className="w-full sm:w-auto min-h-[46px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-40 text-[#04070D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              {isSendingGuest
                ? 'Generando Pase QR de 1 uso...'
                : 'Solicitar Pase Cortesía y Enviar QR'}
            </button>

            {guestError && (
              <p role="alert" className="text-xs text-rose-400 font-medium">
                {guestError}
              </p>
            )}
            {guestSuccess && (
              <div
                role="status"
                className="rounded-xl bg-emerald-950/50 border border-emerald-500/45 px-3.5 py-2.5 text-xs font-semibold text-emerald-100 flex items-start gap-2"
              >
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{guestSuccess}</span>
              </div>
            )}
          </form>

          <div className="space-y-3 border-t border-white/8 pt-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
              Tus pases de cortesía emitidos ({guestPasses.length})
            </h3>
            {guestPasses.length === 0 ? (
              <p className="text-xs text-slate-400 py-2">
                Todavía no has solicitado ningún pase de cortesía este mes.
              </p>
            ) : (
              <div className="space-y-3">
                {guestPasses.map((pass) => {
                  const normalizedStatus = normalizeGuestPassStatus(pass.status);
                  const qrValue = pass.qrPayload || buildGuestPassQrPayload(pass.code);
                  return (
                    <div
                      key={pass.id}
                      className="rounded-xl bg-[#06080D] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="space-y-1 min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="text-sm font-bold text-white">{pass.guestName}</p>
                          <span
                            className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                              normalizedStatus === 'convertido'
                                ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                                : normalizedStatus === 'usado'
                                  ? 'bg-slate-700/60 text-slate-300 border border-white/10'
                                  : normalizedStatus === 'anulado'
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                    : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                            }`}
                          >
                            {normalizedStatus === 'convertido'
                              ? `¡Se hizo socio! +${pass.pointsAwardedAmount || REFERRAL_CONVERSION_POINTS} pts`
                              : normalizedStatus === 'usado'
                                ? 'QR usado (1 acceso)'
                                : normalizedStatus === 'anulado'
                                  ? 'Anulado'
                                  : 'QR Activo · 1 solo uso'}
                          </span>
                        </div>
                        {pass.guestEmail && (
                          <p className="text-xs text-slate-300 flex items-center gap-1.5">
                            <Mail className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
                            <span className="truncate">{pass.guestEmail}</span>
                            {pass.emailSent && (
                              <span className="text-[10px] font-semibold text-emerald-300">
                                · Email enviado ✓
                              </span>
                            )}
                          </p>
                        )}
                        <p className="text-[11px] font-mono text-slate-400 flex items-center gap-1.5">
                          <Ticket className="w-3.5 h-3.5 text-[#33C1FF]" />
                          {pass.code} · {pass.createdAt}
                        </p>
                      </div>

                      {normalizedStatus === 'activo' ? (
                        <div className="flex items-center gap-3 shrink-0">
                          <div className="p-1.5 rounded-xl bg-white border border-[#00A8FF]/50">
                            <RealQrCode
                              value={qrValue}
                              size={76}
                              label={`Pase QR de un solo uso ${pass.code}`}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="text-xs font-mono text-slate-500 shrink-0">
                          {normalizedStatus === 'convertido' ? 'Puntos acreditados ✓' : 'Código consumido'}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 4: FIT CAFÉ — CARTA DIGITAL CON PASO DE PÁGINAS                */}
      {/* ===================================================================== */}
      {subtab === 'cafeteria' && (
        <div className="space-y-6">
          {/* Interactive Page-Flip Digital Carta */}
          <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 overflow-hidden">
            <div className="p-5 border-b border-white/8 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-[#33C1FF]">
                  Carta Digital Interactiva · Pasa las páginas
                </p>
                <h2 className="text-xl sm:text-2xl font-bold text-white flex items-center gap-2 mt-0.5">
                  <Coffee className="w-5 h-5 text-[#00A8FF]" />
                  {activeCartaPage.title}
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">{activeCartaPage.subtitle}</p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={cartaPageIdx === 0}
                  onClick={() => setCartaPageIdx((p) => Math.max(0, p - 1))}
                  aria-label="Página anterior de la carta"
                  className="min-h-[40px] px-3 rounded-xl bg-[#06080D] border border-white/12 disabled:opacity-35 text-xs font-bold text-white flex items-center gap-1 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Anterior
                </button>
                <span className="text-xs font-mono text-[#33C1FF] px-2">
                  {cartaPageIdx + 1} / {CARTA_PAGES.length}
                </span>
                <button
                  type="button"
                  disabled={cartaPageIdx === CARTA_PAGES.length - 1}
                  onClick={() => setCartaPageIdx((p) => Math.min(CARTA_PAGES.length - 1, p + 1))}
                  aria-label="Página siguiente de la carta"
                  className="min-h-[40px] px-3 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-35 text-[#04070D] text-xs font-bold flex items-center gap-1 cursor-pointer"
                >
                  Siguiente
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Flip Page Body */}
            <div className="p-5 bg-[#06080D]">
              {activeCartaPage.type === 'cover' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-center">
                  <img
                    src={CAFE_DISCO_CERRADO_IMG}
                    alt="Portada Disco Olímpico 20 kg Fit Café"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[280px] object-contain rounded-xl"
                  />
                  <img
                    src={CAFE_CARTA_ABIERTA_IMG}
                    alt="Carta abierta Fit Café"
                    referrerPolicy="no-referrer"
                    className="w-full max-h-[280px] object-contain rounded-xl"
                  />
                </div>
              )}

              {activeCartaPage.type === 'food' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {CAFE_MENU.filter(
                    (i) =>
                      i.category === 'Plancha & Sandwichera Fit' ||
                      i.category === 'Vitrina Fría & Bowls'
                  ).map((item) => {
                    const pricing = calculateFounderPrice(
                      item.standardPrice,
                      profile.founderDiscountCafePct
                    );
                    return (
                      <div
                        key={`p1-${item.id}`}
                        className="rounded-xl bg-[#0D121B] border border-white/10 p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">{item.name}</p>
                          <p className="text-xs text-slate-400">{item.description}</p>
                          <p className="text-[11px] font-mono text-[#33C1FF] mt-1">{item.macros}</p>
                        </div>
                        <span className="font-mono font-bold text-white shrink-0">
                          {pricing.finalPrice.toFixed(2)} €
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}

              {activeCartaPage.type === 'drinks' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                  {CAFE_MENU.filter(
                    (i) =>
                      i.category === 'Café, Matcha & Batidos' ||
                      i.category === 'Dulces Fit de Vitrina'
                  ).map((item) => {
                    const pricing = calculateFounderPrice(
                      item.standardPrice,
                      profile.founderDiscountCafePct
                    );
                    return (
                      <div
                        key={`p2-${item.id}`}
                        className="rounded-xl bg-[#0D121B] border border-white/10 p-4 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-white">{item.name}</p>
                          <p className="text-xs text-slate-400">{item.description}</p>
                          <p className="text-[11px] font-mono text-[#33C1FF] mt-1">{item.macros}</p>
                        </div>
                        <span className="font-mono font-bold text-white shrink-0">
                          {pricing.finalPrice.toFixed(2)} €
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="px-5 py-3 border-t border-white/8 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-400">
              <span>Presenta tu QR en Fit Café para sumar puntos en cada compra</span>
              <div className="flex items-center gap-4">
                <a
                  href="https://fitnesdreamcalculator.lovable.app"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#33C1FF] font-semibold hover:underline"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  Calculadora Macros
                </a>
                <a
                  href={CAFE_DOSIER_PDF_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#33C1FF] font-semibold hover:underline"
                >
                  <FileText className="w-3.5 h-3.5" />
                  PDF Carta
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>

          {cafeTicket && (
            <div
              role="status"
              className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/45 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <p className="text-sm font-semibold text-white">
                  Pedido en barra Fit Café: {cafeTicket.itemName}
                </p>
                <p className="text-xs text-slate-300">
                  Total: <strong className="font-mono">{cafeTicket.price.toFixed(2)} €</strong> ·
                  Enseña tu QR para sumar puntos
                </p>
              </div>
              <span className="text-base font-bold font-mono text-[#33C1FF]">
                {cafeTicket.code}
              </span>
            </div>
          )}

          {/* Category Filter + Full Orderable Grid */}
          <div className="flex flex-wrap items-center gap-2">
            {CAFE_CATEGORIES.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setCafeCategory(category)}
                className={`min-h-[38px] px-3 rounded-xl text-xs font-semibold cursor-pointer ${
                  cafeCategory === category
                    ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                    : 'bg-[#0D121B] text-slate-300 border border-white/10 hover:text-white'
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredCafeItems.map((item) => {
              const pricing = calculateFounderPrice(
                item.standardPrice,
                profile.founderDiscountCafePct
              );
              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-slate-400 truncate">{item.category}</span>
                      <span className="font-mono text-[#33C1FF] shrink-0">{item.prepTag}</span>
                    </div>
                    <h3 className="text-lg font-bold text-white">{item.name}</h3>
                    <p className="text-xs text-slate-400">{item.description}</p>
                    <p className="text-xs font-mono text-[#33C1FF] pt-1">{item.macros}</p>
                  </div>
                  <div className="pt-3 border-t border-white/8 flex items-center justify-between">
                    <span className="text-lg font-bold font-mono text-white">
                      {pricing.finalPrice.toFixed(2)} €
                    </span>
                    <button
                      type="button"
                      onClick={() => handleOrderCafe(item.name, item.standardPrice)}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold cursor-pointer"
                    >
                      Pedir ahora
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SUBTAB 5: TABLÓN DIGITAL (DJs, Horarios, Avisos) + BUZÓN SUGERENCIAS  */}
      {/* ===================================================================== */}
      {subtab === 'tablon' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left 7 Cols: Digital Noticeboard */}
          <div className="lg:col-span-7 space-y-4">
            <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold text-[#33C1FF]">
                    Comunicados en directo del club
                  </p>
                  <h2 className="text-2xl font-bold text-white flex items-center gap-2 mt-0.5">
                    <Megaphone className="w-5 h-5 text-[#00A8FF]" />
                    Tablón Digital FitnessDreams
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#06080D] border border-white/10">
                  {(
                    [
                      { id: 'todos', label: 'Todo' },
                      { id: 'evento', label: 'Eventos' },
                      { id: 'clases', label: 'Clases' },
                      { id: 'dj', label: 'DJs Finde' },
                      { id: 'horario', label: 'Horarios' },
                      { id: 'aviso', label: 'Sala' },
                    ] as const
                  ).map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setBoardFilter(f.id)}
                      className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                        boardFilter === f.id
                          ? 'bg-[#00A8FF] text-[#04070D]'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              </div>

              {filteredAnnouncements.length === 0 ? (
                <p className="text-xs text-slate-400 py-6 text-center">
                  No hay comunicados publicados en esta categoría todavía.
                </p>
              ) : (
                <div className="space-y-3">
                  {filteredAnnouncements.map((item) => {
                    const isDj = item.category === 'dj';
                    const isHorario = item.category === 'horario';
                    const isEvento = item.category === 'evento';
                    const isClases = item.category === 'clases';
                    return (
                      <article
                        key={item.id}
                        className={`rounded-2xl p-4 border space-y-2.5 ${
                          isDj
                            ? 'bg-violet-950/20 border-violet-500/40'
                            : isHorario
                              ? 'bg-amber-950/15 border-amber-500/35'
                              : isEvento
                                ? 'bg-amber-950/15 border-amber-400/40'
                                : isClases
                                  ? 'bg-emerald-950/15 border-emerald-500/35'
                                  : 'bg-[#06080D] border-white/10'
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span
                            className={`font-bold flex items-center gap-1.5 ${
                              isDj
                                ? 'text-violet-300'
                                : isHorario
                                  ? 'text-amber-300'
                                  : isEvento
                                    ? 'text-amber-300'
                                    : isClases
                                      ? 'text-emerald-300'
                                      : 'text-[#33C1FF]'
                            }`}
                          >
                            {isDj ? (
                              <Disc3 className="w-4 h-4" />
                            ) : isHorario ? (
                              <Clock className="w-4 h-4" />
                            ) : isEvento ? (
                              <Sparkles className="w-4 h-4" />
                            ) : isClases ? (
                              <CalendarDays className="w-4 h-4" />
                            ) : (
                              <Megaphone className="w-4 h-4" />
                            )}
                            {isDj
                              ? `Sesión DJ · ${item.djStyle || 'Live Set'}`
                              : isHorario
                                ? 'Horario Especial'
                                : isEvento
                                  ? 'Evento / Cartel'
                                  : isClases
                                    ? 'Clases Dirigidas'
                                    : 'Aviso de Sala'}
                          </span>
                          <span className="font-mono text-slate-400">{item.scheduleLabel}</span>
                        </div>

                        <h3 className="text-lg font-bold text-white">{item.title}</h3>
                        {isDj && item.djName && (
                          <p className="text-xs font-semibold text-violet-200">
                            Cabina: {item.djName} {item.djStyle ? `· Estilo ${item.djStyle}` : ''}
                          </p>
                        )}
                        <p className="text-sm text-slate-300 leading-relaxed">{item.body}</p>

                        {item.mediaType === 'image' && item.mediaUrl && (
                          <div className="rounded-xl overflow-hidden border border-white/10 bg-[#04070D]">
                            <img
                              src={item.mediaUrl}
                              alt={`Cartel: ${item.title}`}
                              className="w-full max-h-72 object-cover"
                            />
                          </div>
                        )}

                        {item.mediaType === 'video' && item.mediaUrl && (
                          <a
                            href={item.mediaUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-2 min-h-[38px] px-3.5 py-2 rounded-xl bg-[#00A8FF]/15 hover:bg-[#00A8FF]/25 border border-[#00A8FF]/45 text-xs font-bold text-[#33C1FF]"
                          >
                            <Video className="w-4 h-4 shrink-0" />
                            Ver vídeo del comunicado
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>

          {/* Right 5 Cols: Member Suggestions Box (Private — only shows own suggestions & club replies) */}
          <div className="lg:col-span-5 space-y-4">
            <form
              onSubmit={(e) => void handleSendSuggestion(e)}
              className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-5 sm:p-6 space-y-4"
            >
              <div>
                <p className="text-xs font-semibold text-[#33C1FF]">
                  Te escuchamos · Mejora tu gimnasio
                </p>
                <h2 className="text-xl font-bold text-white flex items-center gap-2 mt-0.5">
                  <MessageSquarePlus className="w-5 h-5 text-[#00A8FF]" />
                  Buzón de Sugerencias
                </h2>
                <p className="text-xs text-slate-400 mt-1">
                  Propón música para los DJs, nuevas clases, detalles de sala o productos para el Fit Café.
                </p>
              </div>

              {suggestionNotice && (
                <div
                  role="status"
                  className="rounded-xl bg-emerald-950/50 border border-emerald-500/45 px-3.5 py-2.5 text-xs font-semibold text-emerald-100"
                >
                  {suggestionNotice}
                </div>
              )}

              <div>
                <label htmlFor="sugg-category" className="block text-xs text-slate-400 mb-1.5">
                  Área
                </label>
                <select
                  id="sugg-category"
                  value={suggestionCategory}
                  onChange={(e) =>
                    setSuggestionCategory(e.target.value as MemberSuggestionCategory)
                  }
                  className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm text-white"
                >
                  {SUGGESTION_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="sugg-message" className="block text-xs text-slate-400 mb-1.5">
                  Tu sugerencia
                </label>
                <textarea
                  id="sugg-message"
                  rows={4}
                  value={suggestionText}
                  onChange={(e) => setSuggestionText(e.target.value)}
                  placeholder="Cuéntanos qué te gustaría ver en FitnessDreams..."
                  className="w-full rounded-xl bg-[#06080D] border border-white/12 p-3 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00A8FF]"
                />
              </div>

              <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={suggestionAnonymous}
                  onChange={(e) => setSuggestionAnonymous(e.target.checked)}
                  className="w-4 h-4 accent-[#00A8FF]"
                />
                Enviar de forma anónima (si no, se envía como @{myAlias})
              </label>

              <button
                type="submit"
                className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Enviar sugerencia al club
              </button>
            </form>

            {myOwnSuggestions.length > 0 && (
              <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-3">
                <div>
                  <p className="text-xs font-bold text-[#33C1FF]">Privado · Solo visible para ti</p>
                  <h3 className="text-sm font-bold text-white mt-0.5">
                    Tus sugerencias enviadas y respuestas del club
                  </h3>
                </div>
                <div className="space-y-2.5">
                  {myOwnSuggestions.map((s) => (
                    <div
                      key={s.id}
                      className="rounded-xl bg-[#06080D] border border-white/10 p-3.5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-bold text-[#33C1FF]">{s.category}</span>
                        <span className="text-slate-500">{s.createdAtLabel}</span>
                      </div>
                      <p className="text-xs text-slate-200 leading-relaxed">{s.message}</p>
                      {s.adminReply ? (
                        <div className="rounded-lg bg-emerald-950/35 border border-emerald-500/35 px-3 py-2 space-y-1">
                          <p className="text-[11px] font-bold text-emerald-300 flex items-center gap-1.5">
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                            Respuesta de {s.repliedByName || 'Dirección FitnessDreams'}
                          </p>
                          <p className="text-xs text-emerald-100 leading-relaxed">{s.adminReply}</p>
                        </div>
                      ) : (
                        <p className="text-[11px] text-slate-500">
                          Recibida por Dirección · Pendiente de respuesta
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
