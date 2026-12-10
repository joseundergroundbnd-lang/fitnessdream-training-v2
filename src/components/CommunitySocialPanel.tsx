import React, { useEffect, useMemo, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  Camera,
  Check,
  Dumbbell,
  Flame,
  Lock,
  MessageCircle,
  Mic,
  Play,
  QrCode,
  Send,
  Share2,
  Square,
  Swords,
  Trophy,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { getMachineByCode } from '../data/teljuCatalog';
import type {
  ActiveExercise,
  ClubFriendProfile,
  CoachRoutine,
  GymBroMessage,
  MemberProfile,
  PeerChallengeMode,
  PeerWorkoutChallenge,
  SharedWorkoutPost,
} from '../types/gym';
import { canShareWorkoutWithMember } from '../utils/gymLogic';
import {
  computeGymBroExerciseLeaderboard,
  encodeGymBroQrPayload,
  getDisplayAlias,
  parseGymBroQrPayload,
} from '../utils/memberExperience';
import {
  MAX_AUDIO_RECORDING_SECONDS,
  selectBestAudioMimeType,
  validateAudioPayload,
} from '../utils/messaging';
import { RealQrCode } from './RealQrCode';

interface CommunitySocialPanelProps {
  profile: MemberProfile;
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
}

const GYM_BRO_EXERCISES = [
  'Press Banca Telju',
  'Sentadilla Rack',
  'Mancuerna 70 kg',
  'Prensa 45° Telju',
  'Dominadas / Jalón Pecho',
  'Plancha Abdominal',
  'Remo Concept / Cinta 1 km',
];

function getInitials(label: string): string {
  const clean = label.replace(/^@/, '').trim();
  return clean.slice(0, 2).toUpperCase() || 'FD';
}

export const CommunitySocialPanel: React.FC<CommunitySocialPanelProps> = ({
  profile,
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
}) => {
  const myAlias = getDisplayAlias(profile.alias, profile.name);
  const myGymBroQrPayload = useMemo(
    () => encodeGymBroQrPayload(profile.founderNumber, myAlias),
    [profile.founderNumber, myAlias]
  );

  const acceptedFriends = useMemo(
    () => friends.filter((f) => f.status === 'amigo'),
    [friends]
  );
  const incomingRequests = useMemo(
    () => friends.filter((f) => f.status === 'solicitud-recibida'),
    [friends]
  );

  // QR Gym Bro Scanner State
  const [showQrPanel, setShowQrPanel] = useState<'my-qr' | 'scan'>('my-qr');
  const [qrInputCode, setQrInputCode] = useState('');
  const [qrNotice, setQrNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  // Detailed Exercise Challenge Creator State (string drafts prevent mobile backspace-to-0 & stepMismatch bugs)
  const [challengeOpponentId, setChallengeOpponentId] = useState<string>(
    acceptedFriends[0]?.id ?? friends[0]?.id ?? ''
  );
  const [exerciseName, setExerciseName] = useState<string>(GYM_BRO_EXERCISES[0]);
  const [challengeMode, setChallengeMode] = useState<PeerChallengeMode>('fuerza');
  const [weightInput, setWeightInput] = useState<string>('80');
  const [setsInput, setSetsInput] = useState<string>('4');
  const [repsInput, setRepsInput] = useState<string>('8');
  const [durationInput, setDurationInput] = useState<string>('45');
  const [scheduledForToday, setScheduledForToday] = useState<boolean>(true);
  const [stakeNote, setStakeNote] = useState<string>('Quien pierda invita al Pro-Coffee en Fit Café');
  const [challengeFeedback, setChallengeFeedback] = useState<string | null>(null);
  const [challengeError, setChallengeError] = useState<string | null>(null);

  useEffect(() => {
    if (acceptedFriends.length === 0) return;
    if (!acceptedFriends.some((f) => f.id === challengeOpponentId)) {
      setChallengeOpponentId(acceptedFriends[0].id);
    }
  }, [acceptedFriends, challengeOpponentId]);

  const parseDecimalDraft = (raw: string): number | null => {
    const normalized = raw.replace(',', '.').trim();
    if (!normalized) return null;
    const parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : null;
  };

  const adjustWeightBy = (delta: number) => {
    const current = parseDecimalDraft(weightInput) ?? 0;
    const next = Math.max(0, Math.min(500, Math.round((current + delta) * 100) / 100));
    setWeightInput(String(next));
    setChallengeError(null);
  };

  // Exercise Ranking Filter
  const [rankingExerciseFilter, setRankingExerciseFilter] = useState<string>('todos');
  const exerciseLeaderboard = useMemo(
    () => computeGymBroExerciseLeaderboard(peerChallenges, rankingExerciseFilter),
    [peerChallenges, rankingExerciseFilter]
  );

  // Gym Bro Chat (Text + Audio) State
  const [activeChatFriendId, setActiveChatFriendId] = useState<string>(
    acceptedFriends[0]?.id ?? ''
  );
  const [broTextDraft, setBroTextDraft] = useState('');
  const [broAudioError, setBroAudioError] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const recordTimerRef = useRef<number | null>(null);
  const recordDurationRef = useRef<number>(0);

  // Workout Sharing State
  const [shareSource, setShareSource] = useState<string>('active-workout');
  const [shareRecipientId, setShareRecipientId] = useState<string>('all-friends');
  const [shareNote, setShareNote] = useState<string>('');
  const [shareFeedback, setShareFeedback] = useState<string | null>(null);
  const [shareError, setShareError] = useState<string | null>(null);

  const stopQrCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      stopQrCamera();
      if (recordTimerRef.current) window.clearInterval(recordTimerRef.current);
    };
  }, []);

  const processQrString = (raw: string) => {
    const parsed = parseGymBroQrPayload(raw);
    if (!parsed.valid || !parsed.memberCode) {
      setQrNotice({
        ok: false,
        text: 'Código QR no reconocido. Usa el QR Gym Bro (FD-BRO:...) de otro socio.',
      });
      return;
    }
    const res = onAddGymBroByQr(parsed.memberCode, parsed.alias ?? parsed.memberCode);
    setQrNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      setQrInputCode('');
      stopQrCamera();
    }
  };

  const handleStartQrScanner = async () => {
    setQrNotice(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setQrNotice({
        ok: false,
        text: 'Tu navegador no permite abrir la cámara aquí. Pega el código QR Gym Bro abajo.',
      });
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (!videoRef.current) return;
        videoRef.current.srcObject = stream;
        void videoRef.current.play();

        const scanLoop = () => {
          const video = videoRef.current;
          const canvas = canvasRef.current;
          if (!video || !canvas || !streamRef.current) return;
          if (video.readyState >= 2 && video.videoWidth > 0) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
              const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
              const decoded = jsQR(imgData.data, imgData.width, imgData.height);
              if (decoded?.data) {
                processQrString(decoded.data);
                return;
              }
            }
          }
          rafRef.current = requestAnimationFrame(scanLoop);
        };
        rafRef.current = requestAnimationFrame(scanLoop);
      }, 100);
    } catch {
      setQrNotice({
        ok: false,
        text: 'No se pudo abrir la cámara. Introduce o pega el código Gym Bro manualmente.',
      });
    }
  };

  const handleSubmitPeerChallenge = (e: React.FormEvent) => {
    e.preventDefault();
    const opponent = acceptedFriends.find((f) => f.id === challengeOpponentId) ?? acceptedFriends[0];
    if (!opponent) {
      setChallengeError('Añade y acepta primero al menos 1 Gym Bro por QR.');
      return;
    }

    let resolvedWeightKg: number | undefined;
    let resolvedSets: number | undefined;
    let resolvedReps: number | undefined;
    let resolvedDurationSec: number | undefined;

    if (challengeMode === 'fuerza') {
      const parsedWeight = parseDecimalDraft(weightInput);
      const parsedSets = parseDecimalDraft(setsInput);
      const parsedReps = parseDecimalDraft(repsInput);
      if (parsedWeight === null || parsedWeight <= 0 || parsedWeight > 500) {
        setChallengeError('Introduce un peso válido entre 1 y 500 kg (puedes usar decimales como 22,5 o 80).');
        return;
      }
      if (parsedSets === null || parsedSets < 1 || parsedSets > 30) {
        setChallengeError('Introduce un número válido de series (entre 1 y 30).');
        return;
      }
      if (parsedReps === null || parsedReps < 1 || parsedReps > 200) {
        setChallengeError('Introduce un número válido de repeticiones (entre 1 y 200).');
        return;
      }
      resolvedWeightKg = Math.round(parsedWeight * 100) / 100;
      resolvedSets = Math.round(parsedSets);
      resolvedReps = Math.round(parsedReps);
    } else {
      const parsedDuration = parseDecimalDraft(durationInput);
      if (parsedDuration === null || parsedDuration < 5 || parsedDuration > 3600) {
        setChallengeError('Introduce un tiempo objetivo válido entre 5 y 3600 segundos.');
        return;
      }
      resolvedDurationSec = Math.round(parsedDuration);
    }

    setChallengeError(null);

    const oppAlias = getDisplayAlias(opponent.alias, opponent.name);
    const targetGoal =
      challengeMode === 'fuerza'
        ? `${resolvedSets} series × ${resolvedReps} reps con ${resolvedWeightKg} kg`
        : `Aguantar / completar en ${resolvedDurationSec} segundos`;

    onCreatePeerChallenge({
      opponentId: opponent.id,
      opponentCode: opponent.memberTag,
      opponentName: opponent.name,
      opponentAlias: oppAlias,
      exerciseName,
      challengeMode,
      weightKg: resolvedWeightKg,
      sets: resolvedSets,
      reps: resolvedReps,
      durationSec: resolvedDurationSec,
      scheduledForToday,
      workoutTitle: `Duelo ${exerciseName}`,
      targetGoal,
      stakeNote: stakeNote.trim() || 'Reto Gym Bro (+100 pts ranking)',
    });

    setChallengeFeedback(
      `Reto de ${exerciseName} enviado en tiempo real a @${oppAlias}${
        scheduledForToday ? ' (visible hoy en Inicio)' : ''
      }.`
    );
    window.setTimeout(() => setChallengeFeedback(null), 4000);
  };

  // Gym Bro Chat Helpers
  const activeChatFriend = useMemo(
    () => acceptedFriends.find((f) => f.id === activeChatFriendId) ?? acceptedFriends[0] ?? null,
    [acceptedFriends, activeChatFriendId]
  );

  const visibleBroMessages = useMemo(() => {
    if (!activeChatFriend) return [];
    return gymBroMessages.filter((m) => m.friendId === activeChatFriend.id);
  }, [gymBroMessages, activeChatFriend]);

  const handleSendBroText = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatFriend || !broTextDraft.trim()) return;
    onSendGymBroMessage({
      friendId: activeChatFriend.id,
      senderRole: 'self',
      senderAlias: myAlias,
      kind: 'text',
      text: broTextDraft.trim(),
    });
    setBroTextDraft('');
  };

  const handleStartAudioRecord = async () => {
    if (!activeChatFriend) return;
    setBroAudioError(null);
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setBroAudioError('Tu navegador no soporta grabación de audio directa.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mimeType = selectBestAudioMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      audioChunksRef.current = [];
      recordDurationRef.current = 0;
      setRecordingSec(0);
      setIsRecording(true);

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) audioChunksRef.current.push(ev.data);
      };

      recorder.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        if (recordTimerRef.current) {
          window.clearInterval(recordTimerRef.current);
          recordTimerRef.current = null;
        }
        setIsRecording(false);
        const blob = new Blob(audioChunksRef.current, {
          type: mimeType || 'audio/webm',
        });
        const reader = new FileReader();
        reader.onloadend = () => {
          const dataUrl = typeof reader.result === 'string' ? reader.result : '';
          const check = validateAudioPayload(dataUrl);
          if (!check.valid) {
            setBroAudioError(check.error ?? 'Audio no válido.');
            return;
          }
          onSendGymBroMessage({
            friendId: activeChatFriend.id,
            senderRole: 'self',
            senderAlias: myAlias,
            kind: 'audio',
            audioUrl: dataUrl,
            audioDurationSec: Math.max(1, recordDurationRef.current),
          });
        };
        reader.readAsDataURL(blob);
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      recordTimerRef.current = window.setInterval(() => {
        recordDurationRef.current += 1;
        setRecordingSec(recordDurationRef.current);
        if (recordDurationRef.current >= MAX_AUDIO_RECORDING_SECONDS) {
          recorder.stop();
        }
      }, 1000);
    } catch {
      setBroAudioError('Activa el permiso del micrófono para enviar notas de voz a tu Gym Bro.');
    }
  };

  const handleStopAudioRecord = () => {
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  };

  // Workout Sharing
  const selectedShareTargetFriend = useMemo(
    () => friends.find((f) => f.id === shareRecipientId) ?? null,
    [friends, shareRecipientId]
  );

  const sharePermission = useMemo(() => {
    if (shareRecipientId === 'all-friends') {
      if (acceptedFriends.length === 0) {
        return {
          allowed: false,
          reason: 'Añade al menos 1 Gym Bro por QR para compartir tus entrenamientos.',
        };
      }
      return { allowed: true, reason: null };
    }
    if (!selectedShareTargetFriend) {
      return { allowed: false, reason: 'Selecciona un Gym Bro válido.' };
    }
    return canShareWorkoutWithMember(selectedShareTargetFriend);
  }, [acceptedFriends.length, selectedShareTargetFriend, shareRecipientId]);

  const handleSubmitShareWorkout = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sharePermission.allowed) {
      setShareError(sharePermission.reason ?? 'Conecta primero como Gym Bro.');
      return;
    }
    setShareError(null);

    let workoutTitle = activeWorkoutTitle;
    let machineCodes = activeExercises.map((ex) => ex.machineCode);
    let baseSummary =
      activeExercises.length > 0
        ? activeExercises
            .map((ex) => `${ex.sets.length}× ${ex.machineName}`)
            .slice(0, 4)
            .join(' · ')
        : 'Sesión personalizada FitnessDreams';

    if (shareSource !== 'active-workout') {
      const routine = coachRoutines.find((r) => r.id === shareSource);
      if (routine) {
        workoutTitle = routine.title;
        machineCodes = routine.exercises.map((ex) => ex.machineCode);
        baseSummary = routine.exercises
          .map((ex) => {
            const m = getMachineByCode(ex.machineCode);
            return `${ex.targetSets}×${ex.targetReps} ${m?.name ?? ex.machineCode}`;
          })
          .slice(0, 4)
          .join(' · ');
      }
    }

    const finalSummary = shareNote.trim()
      ? `${shareNote.trim()} — ${baseSummary}`
      : baseSummary;
    const targetAlias = selectedShareTargetFriend
      ? `@${getDisplayAlias(selectedShareTargetFriend.alias, selectedShareTargetFriend.name)}`
      : 'tu Gym Bro';
    const sharedWithLabel =
      shareRecipientId === 'all-friends'
        ? `Compartido con tus Gym Bros (${acceptedFriends.length})`
        : `Compartido con ${targetAlias}`;

    onShareWorkout({
      workoutTitle,
      summary: finalSummary,
      machineCodes,
      sharedWithLabel,
    });

    setShareNote('');
    setShareFeedback(`Entrenamiento «${workoutTitle}» compartido (${sharedWithLabel}).`);
    window.setTimeout(() => setShareFeedback(null), 4000);
  };

  return (
    <div className="space-y-6">
      {/* TOP GRID: QR GYM BRO CONNECT & LIST (5 COLS) + DETAILED EXERCISE CHALLENGE CREATOR (7 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT 5 COLS: ADD GYM BRO BY QR + GYM BROS LIST */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-semibold text-[#33C1FF]">
                  Conexión directa en sala · Alias @{myAlias}
                </p>
                <h2 className="text-xl font-bold text-white flex items-center gap-2 mt-0.5">
                  <QrCode className="w-5 h-5 text-[#00A8FF]" />
                  Añadir Gym Bro por QR
                </h2>
              </div>

              <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#06080D] border border-white/10">
                <button
                  type="button"
                  onClick={() => {
                    stopQrCamera();
                    setShowQrPanel('my-qr');
                  }}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                    showQrPanel === 'my-qr'
                      ? 'bg-[#00A8FF] text-[#04070D]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Mi QR
                </button>
                <button
                  type="button"
                  onClick={() => setShowQrPanel('scan')}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                    showQrPanel === 'scan'
                      ? 'bg-[#00A8FF] text-[#04070D]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  Escanear
                </button>
              </div>
            </div>

            {showQrPanel === 'my-qr' ? (
              <div className="rounded-xl bg-white p-4 flex flex-col items-center gap-2">
                <RealQrCode
                  value={myGymBroQrPayload}
                  size={156}
                  label={`Código QR Gym Bro de @${myAlias}`}
                />
                <p className="text-xs font-mono font-bold text-slate-900">{myGymBroQrPayload}</p>
                <p className="text-[11px] text-slate-600 text-center">
                  Enséñaselo a tu amigo para enviaros la invitación Gym Bro y retaros.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => (cameraActive ? stopQrCamera() : void handleStartQrScanner())}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Camera className="w-4 h-4" />
                    {cameraActive ? 'Detener cámara' : 'Abrir cámara QR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => processQrString('FD-BRO:FD-044:DiegoBJJ')}
                    className="min-h-[42px] px-3 rounded-xl bg-[#131B28] hover:border-[#00A8FF] border border-white/12 text-xs font-semibold text-slate-200 cursor-pointer"
                  >
                    Simular QR (@DiegoBJJ)
                  </button>
                </div>

                {cameraActive && (
                  <div className="rounded-xl overflow-hidden border border-[#00A8FF]/50 bg-black">
                    <video ref={videoRef} playsInline muted className="w-full h-44 object-cover" />
                    <canvas ref={canvasRef} className="hidden" />
                  </div>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    processQrString(qrInputCode);
                  }}
                  className="flex gap-2"
                >
                  <input
                    type="text"
                    value={qrInputCode}
                    onChange={(e) => setQrInputCode(e.target.value)}
                    placeholder="Pega código: FD-BRO:FD-044:Alias"
                    aria-label="Código QR de tu Gym Bro"
                    className="flex-1 min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs font-mono text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00A8FF]"
                  />
                  <button
                    type="submit"
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#131B28] hover:bg-[#00A8FF] hover:text-[#04070D] border border-white/12 text-xs font-bold text-white cursor-pointer"
                  >
                    Añadir
                  </button>
                </form>
              </div>
            )}

            {qrNotice && (
              <p
                role="status"
                className={`text-xs font-semibold rounded-xl px-3 py-2 border ${
                  qrNotice.ok
                    ? 'bg-emerald-950/45 border-emerald-500/45 text-emerald-200'
                    : 'bg-amber-950/45 border-amber-500/45 text-amber-200'
                }`}
              >
                {qrNotice.text}
              </p>
            )}
          </div>

          {/* Connected Gym Bros & Pending QR Invitations */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Users className="w-5 h-5 text-[#00A8FF]" />
                Tus Gym Bros ({acceptedFriends.length})
              </h3>
              {incomingRequests.length > 0 && (
                <span className="text-xs font-mono font-bold text-amber-300">
                  {incomingRequests.length} invitación{incomingRequests.length > 1 ? 'es' : ''}
                </span>
              )}
            </div>

            <div className="divide-y divide-white/8 border-t border-white/8">
              {friends.map((friend) => {
                const alias = getDisplayAlias(friend.alias, friend.name);
                return (
                  <div
                    key={friend.id}
                    className="py-3 flex flex-wrap items-center justify-between gap-2.5"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-10 h-10 rounded-xl flex items-center justify-center text-xs font-bold font-mono shrink-0 border ${
                          friend.status === 'amigo'
                            ? 'bg-[#00A8FF]/18 border-[#00A8FF] text-[#33C1FF]'
                            : 'bg-[#131B28] border-white/10 text-slate-300'
                        }`}
                      >
                        {getInitials(alias)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-white truncate">@{alias}</p>
                        <p className="text-[11px] text-slate-400 truncate">
                          {friend.specialty} · Racha {friend.streakDays}d
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {friend.status === 'solicitud-recibida' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onFriendAction(friend.id, 'accept')}
                            className="min-h-[36px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                            Aceptar
                          </button>
                          <button
                            type="button"
                            onClick={() => onFriendAction(friend.id, 'remove')}
                            aria-label={`Rechazar invitación de @${alias}`}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#131B28] border border-white/10 text-slate-400 hover:text-rose-400 flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </>
                      )}

                      {friend.status === 'amigo' && (
                        <>
                          <button
                            type="button"
                            onClick={() => setChallengeOpponentId(friend.id)}
                            className="min-h-[36px] px-2.5 rounded-lg bg-[#00A8FF]/18 hover:bg-[#00A8FF] text-[#33C1FF] hover:text-[#04070D] border border-[#00A8FF]/40 text-xs font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Swords className="w-3.5 h-3.5" />
                            Retar
                          </button>
                          <button
                            type="button"
                            onClick={() => setActiveChatFriendId(friend.id)}
                            aria-label={`Abrir chat con @${alias}`}
                            className="min-h-[36px] min-w-[36px] rounded-lg bg-[#131B28] hover:border-[#00A8FF] border border-white/10 text-slate-200 flex items-center justify-center cursor-pointer"
                          >
                            <MessageCircle className="w-4 h-4 text-[#33C1FF]" />
                          </button>
                        </>
                      )}

                      {friend.status === 'ninguno' && (
                        <button
                          type="button"
                          onClick={() => onFriendAction(friend.id, 'send-request')}
                          className="min-h-[36px] px-2.5 rounded-lg bg-[#131B28] border border-white/10 text-xs text-slate-300 hover:text-white cursor-pointer"
                        >
                          Invitar
                        </button>
                      )}

                      {friend.status === 'solicitud-enviada' && (
                        <span className="text-[11px] font-mono text-slate-400">Enviada</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* RIGHT 7 COLS: DETAILED EXERCISE CHALLENGE CREATOR + ACTIVE DUELS */}
        <div className="lg:col-span-7 space-y-5">
          <form
            onSubmit={handleSubmitPeerChallenge}
            className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4"
          >
            <div>
              <p className="text-xs font-semibold text-[#33C1FF]">
                Reto Gym Bro · Ganar suma +100 pts en el ranking del ejercicio
              </p>
              <h2 className="text-2xl font-bold text-white flex items-center gap-2 mt-0.5">
                <Swords className="w-5 h-5 text-[#00A8FF]" />
                Configurar reto contra un Gym Bro
              </h2>
            </div>

            {challengeError && (
              <p role="alert" className="text-xs text-rose-400 font-medium">
                {challengeError}
              </p>
            )}
            {challengeFeedback && (
              <div
                role="status"
                className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3.5 py-2.5 text-xs text-white"
              >
                {challengeFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label htmlFor="bro-opponent" className="block text-xs text-slate-400 mb-1.5">
                  Gym Bro al que retas
                </label>
                <select
                  id="bro-opponent"
                  value={challengeOpponentId}
                  onChange={(e) => setChallengeOpponentId(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm text-white focus:outline-none focus:border-[#00A8FF]"
                >
                  {acceptedFriends.map((f) => (
                    <option key={f.id} value={f.id}>
                      @{getDisplayAlias(f.alias, f.name)}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="bro-exercise" className="block text-xs text-slate-400 mb-1.5">
                  Ejercicio del reto
                </label>
                <select
                  id="bro-exercise"
                  value={exerciseName}
                  onChange={(e) => setExerciseName(e.target.value)}
                  className="w-full min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm text-white focus:outline-none focus:border-[#00A8FF]"
                >
                  {GYM_BRO_EXERCISES.map((ex) => (
                    <option key={ex} value={ex}>
                      {ex}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Mode Switch: Fuerza (Peso/Series/Reps) vs Tiempo (Segundos) */}
            <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#06080D] border border-white/10">
              <button
                type="button"
                onClick={() => setChallengeMode('fuerza')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                  challengeMode === 'fuerza'
                    ? 'bg-[#00A8FF] text-[#04070D]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Por Peso, Series y Reps
              </button>
              <button
                type="button"
                onClick={() => setChallengeMode('tiempo')}
                className={`min-h-[36px] px-3.5 rounded-lg text-xs font-bold cursor-pointer ${
                  challengeMode === 'tiempo'
                    ? 'bg-[#00A8FF] text-[#04070D]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                Por Tiempo (segundos)
              </button>
            </div>

            {challengeMode === 'fuerza' ? (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="bro-weight" className="block text-xs text-slate-400 mb-1">
                    Peso (kg)
                  </label>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => adjustWeightBy(-2.5)}
                      className="min-h-[42px] px-2.5 rounded-xl bg-[#06080D] border border-white/12 text-xs font-bold text-slate-300 hover:text-white hover:border-[#00A8FF]/50 cursor-pointer shrink-0"
                      aria-label="Restar 2,5 kg"
                    >
                      -2,5
                    </button>
                    <input
                      id="bro-weight"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder="Ej. 80"
                      value={weightInput}
                      onChange={(e) => {
                        const sanitized = e.target.value.replace(/[^0-9.,]/g, '');
                        setWeightInput(sanitized);
                        if (challengeError) setChallengeError(null);
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white text-center"
                    />
                    <button
                      type="button"
                      onClick={() => adjustWeightBy(2.5)}
                      className="min-h-[42px] px-2.5 rounded-xl bg-[#06080D] border border-white/12 text-xs font-bold text-slate-300 hover:text-white hover:border-[#00A8FF]/50 cursor-pointer shrink-0"
                      aria-label="Sumar 2,5 kg"
                    >
                      +2,5
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-2 sm:col-span-2 gap-3">
                  <div>
                    <label htmlFor="bro-sets" className="block text-xs text-slate-400 mb-1">
                      Series
                    </label>
                    <input
                      id="bro-sets"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="4"
                      value={setsInput}
                      onChange={(e) => {
                        setSetsInput(e.target.value.replace(/[^0-9]/g, ''));
                        if (challengeError) setChallengeError(null);
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="bro-reps" className="block text-xs text-slate-400 mb-1">
                      Reps
                    </label>
                    <input
                      id="bro-reps"
                      type="text"
                      inputMode="numeric"
                      autoComplete="off"
                      placeholder="8"
                      value={repsInput}
                      onChange={(e) => {
                        setRepsInput(e.target.value.replace(/[^0-9]/g, ''));
                        if (challengeError) setChallengeError(null);
                      }}
                      className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div>
                <label htmlFor="bro-duration" className="block text-xs text-slate-400 mb-1">
                  Tiempo objetivo (segundos)
                </label>
                <input
                  id="bro-duration"
                  type="text"
                  inputMode="numeric"
                  autoComplete="off"
                  placeholder="45"
                  value={durationInput}
                  onChange={(e) => {
                    setDurationInput(e.target.value.replace(/[^0-9]/g, ''));
                    if (challengeError) setChallengeError(null);
                  }}
                  className="w-full sm:w-48 min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-sm font-mono text-white"
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center">
              <div className="sm:col-span-7">
                <label htmlFor="bro-stake" className="block text-xs text-slate-400 mb-1">
                  Apuesta amistosa (opcional)
                </label>
                <input
                  id="bro-stake"
                  type="text"
                  value={stakeNote}
                  onChange={(e) => setStakeNote(e.target.value)}
                  className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white"
                />
              </div>
              <label className="sm:col-span-5 flex items-center gap-2 text-xs text-slate-200 cursor-pointer pt-4">
                <input
                  type="checkbox"
                  checked={scheduledForToday}
                  onChange={(e) => setScheduledForToday(e.target.checked)}
                  className="w-4 h-4 accent-[#00A8FF]"
                />
                Reto para hoy (mostrar en Inicio)
              </label>
            </div>

            <button
              type="submit"
              className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
            >
              <Send className="w-4 h-4" />
              Lanzar reto Gym Bro
            </button>
          </form>

          {/* Active & Completed Duels */}
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
            <h3 className="text-lg font-bold text-white">
              Retos Gym Bro ({peerChallenges.length})
            </h3>
            <div className="divide-y divide-white/8 border-t border-white/8">
              {peerChallenges.map((duel) => {
                const oppAlias = getDisplayAlias(duel.opponentAlias, duel.opponentName);
                return (
                  <div
                    key={duel.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-0.5 min-w-0">
                      <p className="text-xs font-semibold text-[#33C1FF]">
                        {duel.direction === 'recibido'
                          ? `@${oppAlias} te reta`
                          : `Retaste a @${oppAlias}`}{' '}
                        ·{' '}
                        <span
                          className={
                            duel.status === 'completado'
                              ? 'text-emerald-400'
                              : duel.status === 'aceptado'
                                ? 'text-[#33C1FF]'
                                : 'text-amber-300'
                          }
                        >
                          {duel.status === 'completado'
                            ? `Ganó @${duel.winnerAlias ?? myAlias} (+${duel.pointsAwarded ?? 100} pts)`
                            : duel.status === 'aceptado'
                              ? 'En curso'
                              : duel.status === 'rechazado'
                                ? 'Rechazado'
                                : 'Pendiente'}
                        </span>
                      </p>
                      <p className="text-sm font-bold text-white">
                        {duel.exerciseName || duel.workoutTitle}
                      </p>
                      <p className="text-xs text-slate-300">{duel.targetGoal}</p>
                      <p className="text-[11px] text-slate-400">{duel.stakeNote}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      {duel.status === 'pendiente' && duel.direction === 'recibido' && (
                        <>
                          <button
                            type="button"
                            onClick={() => onPeerChallengeAction(duel.id, 'accept')}
                            className="min-h-[36px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold cursor-pointer"
                          >
                            Aceptar
                          </button>
                          <button
                            type="button"
                            onClick={() => onPeerChallengeAction(duel.id, 'decline')}
                            className="min-h-[36px] px-3 rounded-lg bg-[#131B28] border border-white/10 text-slate-300 text-xs cursor-pointer"
                          >
                            Rechazar
                          </button>
                        </>
                      )}
                      {duel.status === 'aceptado' && (
                        <button
                          type="button"
                          onClick={() => onPeerChallengeAction(duel.id, 'complete')}
                          className="min-h-[36px] px-3 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/45 text-emerald-300 text-xs font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          Gané (+100 pts)
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => setActiveChatFriendId(duel.opponentId)}
                        className="min-h-[36px] px-2.5 rounded-lg bg-[#131B28] hover:border-[#00A8FF] border border-white/10 text-slate-200 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                      >
                        <MessageCircle className="w-3.5 h-3.5 text-[#33C1FF]" />
                        Chat
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* MIDDLE GRID: RANKING GYM BRO POR EJERCICIO (5 COLS) + CHAT TEXTO/AUDIO GYM BRO (7 COLS) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Per-Exercise Gym Bro Points Ranking */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-[#33C1FF]">Puntos ganados en duelos</p>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-[#00A8FF]" />
                Ranking Gym Bro por Ejercicio
              </h3>
            </div>
            <select
              aria-label="Filtrar ranking Gym Bro por ejercicio"
              value={rankingExerciseFilter}
              onChange={(e) => setRankingExerciseFilter(e.target.value)}
              className="min-h-[36px] rounded-lg bg-[#06080D] border border-white/12 px-2.5 text-xs text-white"
            >
              <option value="todos">Todos los ejercicios</option>
              {GYM_BRO_EXERCISES.map((ex) => (
                <option key={ex} value={ex}>
                  {ex}
                </option>
              ))}
            </select>
          </div>

          {exerciseLeaderboard.length === 0 ? (
            <p className="text-xs text-slate-400 py-4 border-t border-white/8">
              Completa un reto de este ejercicio para estrenar el ranking con tu alias @{myAlias}.
            </p>
          ) : (
            <div className="divide-y divide-white/8 border-t border-white/8">
              {exerciseLeaderboard.map((row, idx) => (
                <div
                  key={`${row.alias}-${row.exerciseName}`}
                  className="py-3 flex items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`w-6 font-mono font-bold text-sm ${
                        idx === 0 ? 'text-[#33C1FF]' : 'text-slate-400'
                      }`}
                    >
                      #{idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">@{row.alias}</p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {row.exerciseName} · {row.wins} {row.wins === 1 ? 'victoria' : 'victorias'}
                      </p>
                    </div>
                  </div>
                  <span className="font-mono font-bold text-sm text-[#33C1FF] shrink-0">
                    {row.points} pts
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Gym Bro Direct Chat (Text + Voice Notes) */}
        <div className="lg:col-span-7 rounded-2xl bg-[#0D121B] border border-[#00A8FF]/30 p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#33C1FF]">
                Habla por texto o nota de voz durante tus retos y entrenos compartidos
              </p>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <MessageCircle className="w-5 h-5 text-[#00A8FF]" />
                Chat Gym Bro{' '}
                {activeChatFriend
                  ? `con @${getDisplayAlias(activeChatFriend.alias, activeChatFriend.name)}`
                  : ''}
              </h3>
            </div>

            {acceptedFriends.length > 0 && (
              <select
                aria-label="Seleccionar Gym Bro para chatear"
                value={activeChatFriend?.id ?? ''}
                onChange={(e) => setActiveChatFriendId(e.target.value)}
                className="min-h-[38px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white"
              >
                {acceptedFriends.map((f) => (
                  <option key={f.id} value={f.id}>
                    @{getDisplayAlias(f.alias, f.name)}
                  </option>
                ))}
              </select>
            )}
          </div>

          {!activeChatFriend ? (
            <p className="text-xs text-slate-400 py-4">
              Conecta con un Gym Bro por QR arriba para abrir el chat de texto y audio.
            </p>
          ) : (
            <>
              <div className="rounded-xl bg-[#06080D] border border-white/8 p-3.5 max-h-60 overflow-y-auto space-y-2.5">
                {visibleBroMessages.length === 0 ? (
                  <p className="text-xs text-slate-500 text-center py-4">
                    Manda un mensaje o nota de voz a @
                    {getDisplayAlias(activeChatFriend.alias, activeChatFriend.name)} para coordinar el reto.
                  </p>
                ) : (
                  visibleBroMessages.map((msg) => {
                    const isSelf = msg.senderRole === 'self';
                    return (
                      <div
                        key={msg.id}
                        className={`flex ${isSelf ? 'justify-end' : 'justify-start'}`}
                      >
                        <div
                          className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-xs space-y-1 ${
                            isSelf
                              ? 'bg-[#00A8FF]/20 border border-[#00A8FF]/45 text-white'
                              : 'bg-[#131B28] border border-white/10 text-slate-200'
                          }`}
                        >
                          <p className="text-[10px] font-bold text-[#33C1FF]">
                            @{msg.senderAlias} · {msg.timestampLabel}
                          </p>
                          {msg.kind === 'audio' && msg.audioUrl ? (
                            <div className="space-y-1">
                              <audio controls src={msg.audioUrl} className="h-8 max-w-full" />
                              <p className="text-[10px] text-slate-400">
                                Nota de voz ({msg.audioDurationSec ?? 5}s)
                              </p>
                            </div>
                          ) : (
                            <p className="leading-relaxed">{msg.text}</p>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {broAudioError && (
                <p role="alert" className="text-xs text-rose-400">
                  {broAudioError}
                </p>
              )}

              <form onSubmit={handleSendBroText} className="flex flex-wrap sm:flex-nowrap gap-2">
                <input
                  type="text"
                  value={broTextDraft}
                  onChange={(e) => setBroTextDraft(e.target.value)}
                  placeholder={`Escribe a @${getDisplayAlias(
                    activeChatFriend.alias,
                    activeChatFriend.name
                  )}...`}
                  aria-label="Mensaje para tu Gym Bro"
                  className="flex-1 min-h-[44px] rounded-xl bg-[#06080D] border border-white/12 px-3.5 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-[#00A8FF]"
                />
                <button
                  type="button"
                  onClick={() =>
                    isRecording ? handleStopAudioRecord() : void handleStartAudioRecord()
                  }
                  aria-label={isRecording ? 'Detener y enviar audio' : 'Grabar nota de voz'}
                  className={`min-h-[44px] px-3.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                    isRecording
                      ? 'bg-rose-600 text-white'
                      : 'bg-[#131B28] hover:border-[#00A8FF] border border-white/12 text-slate-200'
                  }`}
                >
                  {isRecording ? (
                    <>
                      <Square className="w-3.5 h-3.5 fill-current" />
                      {recordingSec}s
                    </>
                  ) : (
                    <>
                      <Mic className="w-4 h-4 text-[#33C1FF]" />
                      Audio
                    </>
                  )}
                </button>
                <button
                  type="submit"
                  className="min-h-[44px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  Enviar
                </button>
              </form>
            </>
          )}
        </div>
      </div>

      {/* BOTTOM SECTION: SHARE WORKOUTS WITH GYM BROS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSubmitShareWorkout}
          className="lg:col-span-5 rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4"
        >
          <div>
            <p className="text-xs font-semibold text-[#33C1FF]">
              Comparte tus rutinas con tus Gym Bros
            </p>
            <h3 className="text-lg font-bold text-white flex items-center gap-2 mt-0.5">
              <Share2 className="w-5 h-5 text-[#00A8FF]" />
              Compartir entrenamiento
            </h3>
          </div>

          {shareError && (
            <div
              role="alert"
              className="rounded-xl bg-rose-950/50 border border-rose-500/40 px-3 py-2 text-xs text-rose-200 flex items-center gap-2"
            >
              <Lock className="w-4 h-4 text-rose-400 shrink-0" />
              <span>{shareError}</span>
            </div>
          )}

          {shareFeedback && (
            <div
              role="status"
              className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3 py-2 text-xs text-white"
            >
              {shareFeedback}
            </div>
          )}

          <div>
            <label htmlFor="share-source" className="block text-xs text-slate-400 mb-1">
              Entrenamiento
            </label>
            <select
              id="share-source"
              value={shareSource}
              onChange={(e) => setShareSource(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white"
            >
              <option value="active-workout">Mi entreno activo: {activeWorkoutTitle}</option>
              {coachRoutines.map((r) => (
                <option key={r.id} value={r.id}>
                  Rutina {r.coachName}: {r.title}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="share-target" className="block text-xs text-slate-400 mb-1">
              Destinatario
            </label>
            <select
              id="share-target"
              value={shareRecipientId}
              onChange={(e) => setShareRecipientId(e.target.value)}
              className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white"
            >
              <option value="all-friends">Todos mis Gym Bros ({acceptedFriends.length})</option>
              {friends.map((f) => (
                <option key={f.id} value={f.id}>
                  @{getDisplayAlias(f.alias, f.name)}{' '}
                  {f.status === 'amigo' ? '(Gym Bro ✓)' : '(Pendiente)'}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="share-comment" className="block text-xs text-slate-400 mb-1">
              Nota (opcional)
            </label>
            <input
              id="share-comment"
              type="text"
              value={shareNote}
              onChange={(e) => setShareNote(e.target.value)}
              placeholder="Ej. Brutal hoy en máquinas Telju"
              className="w-full min-h-[42px] rounded-xl bg-[#06080D] border border-white/12 px-3 text-xs text-white"
            />
          </div>

          <button
            type="submit"
            disabled={!sharePermission.allowed}
            className="w-full min-h-[44px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-40 text-[#04070D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
          >
            <Share2 className="w-4 h-4" />
            Compartir con Gym Bros
          </button>
        </form>

        <div className="lg:col-span-7 rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Dumbbell className="w-5 h-5 text-[#00A8FF]" />
            Entrenamientos compartidos ({sharedWorkouts.length})
          </h3>
          <div className="divide-y divide-white/8 border-t border-white/8">
            {sharedWorkouts.map((post) => {
              const postAlias = getDisplayAlias(post.authorAlias, post.authorName);
              return (
                <article key={post.id} className="py-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-bold text-white">
                      @{postAlias}{' '}
                      <span className="text-xs font-normal text-slate-400">· {post.sharedAt}</span>
                    </p>
                    <span className="text-[11px] text-[#33C1FF]">{post.sharedWithLabel}</span>
                  </div>
                  <p className="text-sm font-semibold text-white">{post.workoutTitle}</p>
                  <p className="text-xs text-slate-300">{post.summary}</p>
                  {post.machineCodes.length > 0 && (
                    <p className="text-[11px] font-mono text-slate-400">
                      {post.machineCodes
                        .map((code) => getMachineByCode(code)?.name ?? code)
                        .join(' · ')}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => onToggleCheerSharedWorkout(post.id)}
                      className={`min-h-[36px] px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 cursor-pointer ${
                        post.cheeredByUser
                          ? 'bg-[#00A8FF]/18 border border-[#00A8FF]/50 text-[#33C1FF]'
                          : 'bg-[#131B28] border border-white/10 text-slate-300'
                      }`}
                    >
                      <Flame className="w-3.5 h-3.5" />
                      Animar ({post.cheersCount})
                    </button>
                    <button
                      type="button"
                      onClick={() => onLoadSharedWorkout(post)}
                      className="min-h-[36px] px-3 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Cargar en mi entreno
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};
