import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Bell,
  BellOff,
  Check,
  CheckCheck,
  CheckCircle2,
  ClipboardList,
  Clock,
  CloudOff,
  CornerUpLeft,
  Download,
  Dumbbell,
  FileText,
  Film,
  Image as ImageIcon,
  Mic,
  Pause,
  Play,
  Plus,
  Search,
  Send,
  Square,
  Trash2,
  Trophy,
  User,
  Volume2,
  X,
} from 'lucide-react';
import type {
  ActiveExercise,
  CoachProfile,
  CoachRoutine,
  CompletedWorkout,
  DirectMessage,
  MessageTopicTag,
} from '../types/gym';
import { getMachineByCode } from '../data/teljuCatalog';
import {
  countRoutineVideos,
  getExerciseVideoByCode,
  type ExerciseVideoAsset,
} from '../data/exerciseVideos';
import {
  ExerciseVideoInlineBadgeButton,
  ExerciseVideoModal,
  RoutineVideoSymbol,
  type PrescribedExerciseMeta,
} from './ExerciseVideoModal';
import { formatSecondsClock, getConversationMessages } from '../utils/gymLogic';
import {
  MAX_AUDIO_RECORDING_SECONDS,
  selectBestAudioMimeType,
  validateAudioPayload,
} from '../utils/messaging';
import {
  buildChatTimeline,
  compressChatImageFile,
  deriveRoutineMuscleFocus,
  encodeRichChatText,
  extractShortClockFromTimestamp,
  formatMessageInboxPreview,
  parseRichChatText,
  readChatBinaryFileAsDataUrl,
  resolveOutgoingReadState,
  resolveRoutineCoverImage,
  resolveRoutineExecutionStatus,
  type ChatMediaType,
  type ChatRoutineStatus,
  type ParsedReplyRef,
} from '../utils/chatSystem';
import type { NotificationPermissionState } from '../utils/notifications';
import { MemberAvatar, MemberPhotoLightbox } from './MemberPhotoTools';

export interface SendDirectMessageResult {
  savedToCloud: boolean;
  error?: string;
}

interface CoachMessageThreadProps {
  viewerRole: 'member' | 'coach';
  coach: CoachProfile;
  memberId: string;
  memberName: string;
  memberAvatar?: string;
  messages: DirectMessage[];
  onSendMessage: (
    msg: Omit<DirectMessage, 'id' | 'timestampLabel'>
  ) => Promise<SendDirectMessageResult | void> | SendDirectMessageResult | void;
  isCloudConnected?: boolean;
  cloudStatusHint?: string;
  onConnectGoogle?: () => Promise<void> | void;
  notificationPermission?: NotificationPermissionState;
  onRequestNotificationPermission?: () => Promise<void> | void;
  onTestNotification?: () => Promise<void> | void;
  compact?: boolean;
  chatContext?: 'coach' | 'reception';
  availableRoutines?: CoachRoutine[];
  onShareRoutineToMember?: (routine: CoachRoutine) => Promise<void> | void;
  onOpenRoutineAction?: (routine: CoachRoutine) => void;
  activeWorkoutTitle?: string;
  activeExercises?: ActiveExercise[];
  completedWorkouts?: CompletedWorkout[];
  interlocutorSubtitle?: string;
  interlocutorStatusLabel?: string;
  isInterlocutorOnline?: boolean;
  onOpenProfile?: () => void;
  onBackMobile?: () => void;
  onMarkThreadRead?: (lastMessageId: string) => void;
  fillHeight?: boolean;
}

interface PendingAttachment {
  mediaType: ChatMediaType;
  fileName: string;
  sizeKb: number;
  dataUrl: string;
}

const WAVEFORM_BARS = [32, 62, 88, 48, 78, 100, 58, 42, 84, 70, 52, 92, 64, 46, 74, 48];
const INITIAL_VISIBLE_MESSAGES = 24;
const LOAD_MORE_STEP = 20;

export const CoachMessageThread: React.FC<CoachMessageThreadProps> = ({
  viewerRole,
  coach,
  memberId,
  memberName,
  memberAvatar,
  messages,
  onSendMessage,
  isCloudConnected,
  cloudStatusHint,
  onConnectGoogle,
  notificationPermission,
  onRequestNotificationPermission,
  onTestNotification,
  compact = false,
  chatContext,
  availableRoutines = [],
  onShareRoutineToMember,
  onOpenRoutineAction,
  activeWorkoutTitle,
  activeExercises,
  completedWorkouts = [],
  interlocutorSubtitle,
  interlocutorStatusLabel,
  isInterlocutorOnline = false,
  onOpenProfile,
  onBackMobile,
  onMarkThreadRead,
  fillHeight = false,
}) => {
  const isReceptionChat =
    chatContext === 'reception' ||
    coach.id === 'coach-recepcion' ||
    coach.id === 'recepcion';

  const [draftText, setDraftText] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [deliveryNotice, setDeliveryNotice] = useState<{
    tone: 'success' | 'warning';
    text: string;
  } | null>(null);
  const [isSending, setIsSending] = useState(false);

  // Lightboxes & Drawers
  const [photoLightboxOpen, setPhotoLightboxOpen] = useState(false);
  const [mediaLightbox, setMediaLightbox] = useState<{
    url: string;
    title: string;
  } | null>(null);
  const [showProfileModal, setShowProfileModal] = useState(false);
  const [showSharedRoutinesModal, setShowSharedRoutinesModal] = useState(false);
  const [showRoutinePickerModal, setShowRoutinePickerModal] = useState(false);
  const [routinePickerSearch, setRoutinePickerSearch] = useState('');
  const [showCompletedPickerModal, setShowCompletedPickerModal] = useState(false);
  const [inspectedRoutine, setInspectedRoutine] = useState<{
    routine?: CoachRoutine;
    fallbackTitle: string;
    fallbackFocus: string;
    fallbackExercisesCount: number;
    sentDate: string;
    status: ChatRoutineStatus;
  } | null>(null);

  // Composer extras: reply quote, attachment popover, pending file
  const [replyTarget, setReplyTarget] = useState<ParsedReplyRef | null>(null);
  const [attachMenuOpen, setAttachMenuOpen] = useState(false);
  const [pendingAttachment, setPendingAttachment] = useState<PendingAttachment | null>(null);

  // Progressive history & scroll management
  const [visibleCount, setVisibleCount] = useState(INITIAL_VISIBLE_MESSAGES);
  const [isNearBottom, setIsNearBottom] = useState(true);
  const [hasUnseenBelow, setHasUnseenBelow] = useState(false);
  const [activeExerciseVideo, setActiveExerciseVideo] = useState<{
    video: ExerciseVideoAsset;
    prescribed?: PrescribedExerciseMeta;
  } | null>(null);

  // Voice audio recording state (preserved 100%)
  const [isRecording, setIsRecording] = useState(false);
  const [recordingSec, setRecordingSec] = useState(0);
  const [recordingMode, setRecordingMode] = useState<'mic' | 'simulado'>('mic');
  const [audioCaption, setAudioCaption] = useState('');
  const [pendingAudio, setPendingAudio] = useState<{
    audioUrl: string;
    durationSec: number;
    mode: 'mic' | 'simulado';
    sizeKb?: number;
  } | null>(null);

  // Audio playback state
  const [playingMsgId, setPlayingMsgId] = useState<string | null>(null);
  const [playbackProgress, setPlaybackProgress] = useState<number>(0);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const recordingSecRef = useRef<number>(0);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const synthTimerRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const feedScrollRef = useRef<HTMLDivElement | null>(null);
  const threadEndRef = useRef<HTMLDivElement | null>(null);
  const prevThreadLenRef = useRef<number>(0);
  const prevThreadKeyRef = useRef<string>('');
  const onMarkThreadReadRef = useRef(onMarkThreadRead);
  onMarkThreadReadRef.current = onMarkThreadRead;
  const lastMarkedKeyRef = useRef<string>('');
  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);
  const docInputRef = useRef<HTMLInputElement | null>(null);
  const attachMenuRef = useRef<HTMLDivElement | null>(null);

  const threadMessages = useMemo(
    () => getConversationMessages(messages, coach.id, memberId),
    [messages, coach.id, memberId]
  );

  // Reset pagination & transient composer menus when switching conversation
  const threadKey = `${coach.id}__${memberId}`;
  useEffect(() => {
    setVisibleCount(INITIAL_VISIBLE_MESSAGES);
    setReplyTarget(null);
    setAttachMenuOpen(false);
    setPendingAttachment(null);
    setFormError(null);
    setDeliveryNotice(null);
    setHasUnseenBelow(false);
    setIsNearBottom(true);
    prevThreadKeyRef.current = threadKey;
    prevThreadLenRef.current = threadMessages.length;
    window.setTimeout(() => {
      if (feedScrollRef.current) {
        feedScrollRef.current.scrollTop = feedScrollRef.current.scrollHeight;
      }
    }, 30);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [threadKey]);

  // Mark thread read at most once per unique (threadKey, latestMessageId)
  const latestThreadMsgId = threadMessages[threadMessages.length - 1]?.id ?? '';
  useEffect(() => {
    if (!onMarkThreadReadRef.current || !latestThreadMsgId) return;
    const markToken = `${threadKey}::${latestThreadMsgId}`;
    if (lastMarkedKeyRef.current === markToken) return;
    lastMarkedKeyRef.current = markToken;
    onMarkThreadReadRef.current(latestThreadMsgId);
  }, [threadKey, latestThreadMsgId]);

  // Auto-scroll when a new message arrives and user is near bottom (or user sent it)
  useEffect(() => {
    if (prevThreadKeyRef.current !== threadKey) return;
    if (threadMessages.length > prevThreadLenRef.current) {
      const latest = threadMessages[threadMessages.length - 1];
      const sentByMe = latest?.senderRole === viewerRole;
      if (sentByMe || isNearBottom) {
        window.setTimeout(() => {
          if (feedScrollRef.current) {
            feedScrollRef.current.scrollTop = feedScrollRef.current.scrollHeight;
          }
        }, 40);
        setHasUnseenBelow(false);
      } else {
        setHasUnseenBelow(true);
      }
    }
    prevThreadLenRef.current = threadMessages.length;
  }, [threadMessages, isNearBottom, viewerRole, threadKey]);

  // Dismiss attachment popover on outside click
  useEffect(() => {
    if (!attachMenuOpen) return;
    const onPointerDown = (ev: MouseEvent) => {
      if (attachMenuRef.current && !attachMenuRef.current.contains(ev.target as Node)) {
        setAttachMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [attachMenuOpen]);

  // Auto-dismiss transient success delivery confirmation
  useEffect(() => {
    if (!deliveryNotice || deliveryNotice.tone !== 'success') return;
    const t = window.setTimeout(() => setDeliveryNotice(null), 3200);
    return () => window.clearTimeout(t);
  }, [deliveryNotice]);

  // Recording elapsed seconds timer with automatic 45s cap
  useEffect(() => {
    if (!isRecording) return;
    recordingSecRef.current = 0;
    setRecordingSec(0);
    const id = window.setInterval(() => {
      recordingSecRef.current += 1;
      setRecordingSec(recordingSecRef.current);
      if (recordingSecRef.current >= MAX_AUDIO_RECORDING_SECONDS) {
        if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
          mediaRecorderRef.current.stop();
        }
        setIsRecording(false);
      }
    }, 1000);
    return () => window.clearInterval(id);
  }, [isRecording]);

  // Cleanup audio streams & playback on unmount
  useEffect(() => {
    return () => {
      stopPlayback();
      cleanupMediaStream();
    };
  }, []);

  const cleanupMediaStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      mediaStreamRef.current = null;
    }
    mediaRecorderRef.current = null;
  };

  const stopPlayback = () => {
    if (audioElRef.current) {
      audioElRef.current.pause();
      audioElRef.current = null;
    }
    if (synthTimerRef.current !== null) {
      window.clearInterval(synthTimerRef.current);
      synthTimerRef.current = null;
    }
    if (audioCtxRef.current) {
      try {
        void audioCtxRef.current.close();
      } catch {
        // Ignore AudioContext close error
      }
      audioCtxRef.current = null;
    }
    setPlayingMsgId(null);
    setPlaybackProgress(0);
  };

  const playAudioUrl = (playId: string, url: string, fallbackDurationSec: number) => {
    if (playingMsgId === playId) {
      stopPlayback();
      return;
    }
    stopPlayback();
    setPlayingMsgId(playId);
    setPlaybackProgress(0);

    const isRealAudio =
      url.startsWith('data:audio') || url.startsWith('blob:') || url.startsWith('http');

    if (isRealAudio) {
      try {
        const audio = new Audio(url);
        audioElRef.current = audio;
        audio.ontimeupdate = () => {
          const dur =
            audio.duration && Number.isFinite(audio.duration)
              ? audio.duration
              : fallbackDurationSec || 5;
          setPlaybackProgress(
            Math.min(100, Math.round((audio.currentTime / Math.max(1, dur)) * 100))
          );
        };
        audio.onended = () => stopPlayback();
        audio.onerror = () => {
          setFormError(
            'Este navegador no pudo reproducir el formato de este audio. Prueba desde Chrome o Safari.'
          );
          stopPlayback();
        };
        void audio.play().catch(() => {
          setFormError(
            'Pulsa de nuevo para permitir la reproducción de audio en tu dispositivo.'
          );
          stopPlayback();
        });
        return;
      } catch {
        // Fallback below
      }
    }

    runSimulatedPlayback(fallbackDurationSec || 5);
  };

  const playVoiceNote = (msg: DirectMessage) => {
    playAudioUrl(msg.id, msg.audioUrl ?? 'synthetic-voice', msg.audioDurationSec ?? 5);
  };

  const runSimulatedPlayback = (durationSec: number) => {
    const safeSec = Math.max(2, Math.min(durationSec, 10));
    const totalMs = safeSec * 1000;
    const startedAt = Date.now();
    synthTimerRef.current = window.setInterval(() => {
      const elapsed = Date.now() - startedAt;
      const pct = Math.min(100, Math.round((elapsed / totalMs) * 100));
      setPlaybackProgress(pct);
      if (elapsed >= totalMs) {
        stopPlayback();
      }
    }, 120);
  };

  const handleStartRecording = async () => {
    setFormError(null);
    setDeliveryNotice(null);
    setPendingAudio(null);
    setAttachMenuOpen(false);

    if (
      typeof navigator !== 'undefined' &&
      navigator.mediaDevices &&
      typeof navigator.mediaDevices.getUserMedia === 'function' &&
      typeof MediaRecorder !== 'undefined'
    ) {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true,
          },
        });
        mediaStreamRef.current = stream;
        chunksRef.current = [];

        const preferredMime = selectBestAudioMimeType(
          typeof MediaRecorder.isTypeSupported === 'function'
            ? (m) => MediaRecorder.isTypeSupported(m)
            : undefined
        );
        const recorderOptions: MediaRecorderOptions = { audioBitsPerSecond: 24000 };
        if (preferredMime) recorderOptions.mimeType = preferredMime;

        let recorder: MediaRecorder;
        try {
          recorder = new MediaRecorder(stream, recorderOptions);
        } catch {
          recorder = new MediaRecorder(stream);
        }
        mediaRecorderRef.current = recorder;

        recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) chunksRef.current.push(ev.data);
        };

        recorder.onstop = () => {
          const duration = Math.max(1, recordingSecRef.current);
          const mimeType = recorder.mimeType || preferredMime || 'audio/webm';
          const blob = new Blob(chunksRef.current, { type: mimeType });
          cleanupMediaStream();

          if (blob.size === 0) {
            setFormError(
              'El micrófono no captó sonido. Mantén la grabación al menos 2 segundos e inténtalo de nuevo.'
            );
            return;
          }

          const reader = new FileReader();
          reader.onloadend = () => {
            const dataUrl = typeof reader.result === 'string' ? reader.result : '';
            const check = validateAudioPayload(dataUrl);
            if (!check.valid) {
              setFormError(check.error ?? 'Error al procesar el audio grabado.');
              return;
            }
            setPendingAudio({
              audioUrl: dataUrl,
              durationSec: duration,
              mode: 'mic',
              sizeKb: Math.max(1, Math.round(dataUrl.length / 1024)),
            });
          };
          reader.readAsDataURL(blob);
        };

        recorder.start(250);
        setRecordingMode('mic');
        setIsRecording(true);
        return;
      } catch (err) {
        cleanupMediaStream();
        const errName = err instanceof Error ? err.name : '';
        if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
          setFormError(
            'Permiso de micrófono denegado. Activa el micrófono en los ajustes del navegador e inténtalo de nuevo.'
          );
          return;
        }
        if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
          setFormError(
            'No se ha detectado ningún micrófono en este dispositivo. Puedes enviar mensajes escritos.'
          );
          return;
        }
        setFormError(
          'No se pudo iniciar el micrófono en este navegador. Comprueba los permisos de audio.'
        );
        return;
      }
    }

    setFormError(
      'Este navegador no soporta grabación de micrófono directa. Usa Chrome en Android o Safari en iPhone.'
    );
  };

  const handleStopRecording = () => {
    if (!isRecording) return;
    setIsRecording(false);
    if (
      recordingMode === 'mic' &&
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== 'inactive'
    ) {
      mediaRecorderRef.current.stop();
    }
  };

  const handleCancelRecording = () => {
    setIsRecording(false);
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      mediaRecorderRef.current.onstop = null;
      mediaRecorderRef.current.stop();
    }
    cleanupMediaStream();
    setPendingAudio(null);
    setAudioCaption('');
  };

  const handleFeedScroll = () => {
    const el = feedScrollRef.current;
    if (!el) return;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;
    const near = distanceFromBottom < 80;
    setIsNearBottom(near);
    if (near) setHasUnseenBelow(false);
  };

  const scrollToLatest = () => {
    if (feedScrollRef.current) {
      feedScrollRef.current.scrollTo({
        top: feedScrollRef.current.scrollHeight,
        behavior: 'smooth',
      });
    }
    setHasUnseenBelow(false);
  };

  const handleLoadEarlierMessages = () => {
    const el = feedScrollRef.current;
    const prevScrollHeight = el ? el.scrollHeight : 0;
    setVisibleCount((prev) => prev + LOAD_MORE_STEP);
    window.requestAnimationFrame(() => {
      if (el) {
        const delta = el.scrollHeight - prevScrollHeight;
        el.scrollTop += delta;
      }
    });
  };

  const handleSelectFile = async (
    ev: React.ChangeEvent<HTMLInputElement>,
    mediaType: ChatMediaType
  ) => {
    const file = ev.target.files?.[0];
    ev.target.value = '';
    setAttachMenuOpen(false);
    if (!file) return;

    setFormError(null);
    try {
      const processed =
        mediaType === 'image'
          ? await compressChatImageFile(file)
          : await readChatBinaryFileAsDataUrl(file);
      setPendingAttachment({
        mediaType,
        fileName: file.name,
        sizeKb: processed.sizeKb,
        dataUrl: processed.dataUrl,
      });
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'No se pudo adjuntar el archivo seleccionado.'
      );
    }
  };

  const dispatchMessage = async (
    payload: Omit<DirectMessage, 'id' | 'timestampLabel'>,
    successText: string
  ) => {
    setIsSending(true);
    setFormError(null);
    setDeliveryNotice(null);
    try {
      const result = await onSendMessage(payload);
      if (result && result.savedToCloud) {
        setDeliveryNotice({ tone: 'success', text: successText });
      } else if (result && result.error) {
        setFormError(result.error);
      } else if (result && !result.savedToCloud) {
        setDeliveryNotice({
          tone: 'warning',
          text: 'Guardado en este dispositivo. Conecta Google para sincronizar en tiempo real.',
        });
      }
      window.setTimeout(() => {
        if (feedScrollRef.current) {
          feedScrollRef.current.scrollTop = feedScrollRef.current.scrollHeight;
        }
      }, 60);
    } finally {
      setIsSending(false);
    }
  };

  const handleSendPendingAudio = async () => {
    if (!pendingAudio || isSending) return;
    const validation = validateAudioPayload(pendingAudio.audioUrl);
    if (!validation.valid) {
      setFormError(validation.error ?? 'Audio no válido.');
      return;
    }

    const defaultLabel =
      viewerRole === 'member'
        ? `Nota de voz de ${memberName}`
        : isReceptionChat
          ? `Nota de voz de ${coach.name}`
          : `Nota de voz de Coach ${coach.name}`;
    const caption = audioCaption.trim() || defaultLabel;

    await dispatchMessage(
      {
        coachId: coach.id,
        memberId,
        senderRole: viewerRole,
        senderName: viewerRole === 'member' ? memberName : coach.name,
        senderAvatar: viewerRole === 'member' ? memberAvatar : coach.avatarUrl,
        kind: 'audio',
        text: caption,
        audioUrl: pendingAudio.audioUrl,
        audioDurationSec: pendingAudio.durationSec,
        audioLabel: caption,
      },
      'Nota de voz enviada'
    );

    setPendingAudio(null);
    setAudioCaption('');
  };

  const handleSendText = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSending) return;
    const cleaned = draftText.trim();
    if (!cleaned && !pendingAttachment) {
      setFormError('Escribe un mensaje, adjunta un archivo o graba una nota de voz.');
      return;
    }

    const encodedText = encodeRichChatText({
      bodyText: cleaned,
      replyTo: replyTarget,
      mediaAttachment: pendingAttachment
        ? {
            mediaType: pendingAttachment.mediaType,
            fileName: pendingAttachment.fileName,
            sizeKb: pendingAttachment.sizeKb,
          }
        : null,
    });

    const attachmentUrl = pendingAttachment?.dataUrl;

    setDraftText('');
    setReplyTarget(null);
    setPendingAttachment(null);

    await dispatchMessage(
      {
        coachId: coach.id,
        memberId,
        senderRole: viewerRole,
        senderName: viewerRole === 'member' ? memberName : coach.name,
        senderAvatar: viewerRole === 'member' ? memberAvatar : coach.avatarUrl,
        kind: 'text',
        text: encodedText,
        attachmentUrl,
        topicTag: isReceptionChat
          ? ('Gestión / Cuotas' as MessageTopicTag)
          : ('Mensaje directo' as MessageTopicTag),
      },
      pendingAttachment ? 'Archivo enviado correctamente' : 'Mensaje enviado'
    );
  };

  const handleSendRoutineInChat = async (routine: CoachRoutine) => {
    if (isSending) return;
    setShowRoutinePickerModal(false);
    setAttachMenuOpen(false);
    setRoutinePickerSearch('');

    const now = new Date();
    const sentDate = now.toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'short',
    });
    const muscleFocus = deriveRoutineMuscleFocus(routine);
    const encoded = encodeRichChatText({
      routineCard: {
        routineId: routine.id,
        title: routine.title,
        muscleFocus,
        exerciseCount: routine.exercises.length,
        sentDate,
      },
      bodyText: routine.coachMessage?.trim()
        ? routine.coachMessage.trim().slice(0, 260)
        : `Te comparto la rutina ${routine.title} para tu próxima sesión.`,
    });

    if (onShareRoutineToMember) {
      try {
        await onShareRoutineToMember(routine);
      } catch {
        // Keep sending the chat card even if optional routine mirror warns
      }
    }

    await dispatchMessage(
      {
        coachId: coach.id,
        memberId,
        senderRole: viewerRole,
        senderName: viewerRole === 'member' ? memberName : coach.name,
        senderAvatar: viewerRole === 'member' ? memberAvatar : coach.avatarUrl,
        kind: 'text',
        text: encoded,
        topicTag: 'Solicitud de rutina',
      },
      `Rutina "${routine.title}" enviada al chat`
    );
  };

  const handleShareCompletedWorkout = async (workout: CompletedWorkout) => {
    if (isSending) return;
    setShowCompletedPickerModal(false);
    setAttachMenuOpen(false);

    const encoded = encodeRichChatText({
      workoutDoneCard: {
        routineId: workout.id,
        title: workout.title,
        durationMin: workout.durationMin || 45,
        volumeKg: Math.round(workout.totalVolumeKg || 0),
        exercisesCount: workout.exercises?.length || workout.totalSets || 0,
        dateIso: workout.dateIso || workout.dateLabel,
      },
      bodyText: `Sesión completada: ${workout.title}.`,
    });

    await dispatchMessage(
      {
        coachId: coach.id,
        memberId,
        senderRole: viewerRole,
        senderName: viewerRole === 'member' ? memberName : coach.name,
        senderAvatar: viewerRole === 'member' ? memberAvatar : coach.avatarUrl,
        kind: 'text',
        text: encoded,
        topicTag: 'Seguimiento',
      },
      'Entrenamiento compartido en el chat'
    );
  };

  const routineById = useMemo(() => {
    const map = new Map<string, CoachRoutine>();
    for (const r of availableRoutines) {
      map.set(r.id, r);
    }
    return map;
  }, [availableRoutines]);

  const sharedRoutinesInThread = useMemo(() => {
    const found: Array<{
      id: string;
      title: string;
      muscleFocus: string;
      exerciseCount: number;
      sentDate: string;
      routine?: CoachRoutine;
      status: ChatRoutineStatus;
    }> = [];
    const seen = new Set<string>();

    for (let i = threadMessages.length - 1; i >= 0; i -= 1) {
      const parsed = parseRichChatText(threadMessages[i].text);
      if (parsed.routineCard && !seen.has(parsed.routineCard.routineId || parsed.routineCard.title)) {
        const key = parsed.routineCard.routineId || parsed.routineCard.title;
        seen.add(key);
        const matched =
          routineById.get(parsed.routineCard.routineId) ||
          availableRoutines.find(
            (r) => r.title.trim().toLowerCase() === parsed.routineCard!.title.trim().toLowerCase()
          );
        found.push({
          id: key,
          title: parsed.routineCard.title,
          muscleFocus: parsed.routineCard.muscleFocus,
          exerciseCount: matched?.exercises.length ?? parsed.routineCard.exerciseCount,
          sentDate: parsed.routineCard.sentDate,
          routine: matched,
          status: resolveRoutineExecutionStatus({
            routineId: parsed.routineCard.routineId,
            routineTitle: parsed.routineCard.title,
            activeWorkoutTitle,
            activeExercises,
            completedWorkouts,
          }),
        });
      }
    }

    if (!isReceptionChat) {
      for (const r of availableRoutines) {
        if (r.coachId !== coach.id && viewerRole === 'coach') continue;
        if (seen.has(r.id)) continue;
        if (
          viewerRole === 'coach' &&
          r.targetMemberId &&
          r.targetMemberId !== 'all' &&
          r.targetMemberId !== memberId
        ) {
          continue;
        }
        seen.add(r.id);
        found.push({
          id: r.id,
          title: r.title,
          muscleFocus: deriveRoutineMuscleFocus(r),
          exerciseCount: r.exercises.length,
          sentDate: r.sentAt,
          routine: r,
          status: resolveRoutineExecutionStatus({
            routineId: r.id,
            routineTitle: r.title,
            activeWorkoutTitle,
            activeExercises,
            completedWorkouts,
          }),
        });
      }
    }
    return found;
  }, [
    threadMessages,
    routineById,
    availableRoutines,
    coach.id,
    memberId,
    viewerRole,
    isReceptionChat,
    activeWorkoutTitle,
    activeExercises,
    completedWorkouts,
  ]);

  const filteredPickerRoutines = useMemo(() => {
    const q = routinePickerSearch.trim().toLowerCase();
    return availableRoutines.filter((r) => {
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.goal.toLowerCase().includes(q) ||
        r.dayLabel.toLowerCase().includes(q) ||
        deriveRoutineMuscleFocus(r).toLowerCase().includes(q)
      );
    });
  }, [availableRoutines, routinePickerSearch]);

  const hiddenMessagesCount = Math.max(0, threadMessages.length - visibleCount);
  const visibleMessages = useMemo(
    () =>
      hiddenMessagesCount > 0
        ? threadMessages.slice(threadMessages.length - visibleCount)
        : threadMessages,
    [threadMessages, hiddenMessagesCount, visibleCount]
  );

  const timelineItems = useMemo(
    () => buildChatTimeline(visibleMessages),
    [visibleMessages]
  );

  const interlocutorName =
    viewerRole === 'member'
      ? isReceptionChat
        ? coach.name
        : `Coach ${coach.name}`
      : memberName;
  const interlocutorAvatar = viewerRole === 'member' ? coach.avatarUrl : memberAvatar;
  const interlocutorRoleLine =
    interlocutorStatusLabel ||
    (viewerRole === 'member'
      ? isInterlocutorOnline
        ? 'Disponible ahora'
        : coach.role
      : isInterlocutorOnline
        ? 'Conectado en la app'
        : interlocutorSubtitle || 'Socio FitnessDreams');

  const canSendRoutines =
    viewerRole === 'coach' && !isReceptionChat && availableRoutines.length > 0;
  const canShareCompleted =
    viewerRole === 'member' && !isReceptionChat && completedWorkouts.length > 0;

  const statusVisual = (status: ChatRoutineStatus) => {
    if (status === 'Completada') {
      return { dot: 'bg-emerald-400', text: 'text-emerald-300' };
    }
    if (status === 'Iniciada') {
      return { dot: 'bg-[#00A8FF]', text: 'text-[#33C1FF]' };
    }
    return { dot: 'bg-slate-400', text: 'text-slate-300' };
  };

  return (
    <div
      className={`rounded-2xl bg-[#0A0E16] border border-white/10 overflow-hidden flex flex-col relative ${
        fillHeight ? 'h-full min-h-[540px]' : ''
      }`}
    >
      {/* Hidden File Inputs for Photo, Video & Document */}
      <input
        ref={imageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => void handleSelectFile(e, 'image')}
      />
      <input
        ref={videoInputRef}
        type="file"
        accept="video/*"
        className="hidden"
        onChange={(e) => void handleSelectFile(e, 'video')}
      />
      <input
        ref={docInputRef}
        type="file"
        accept=".pdf,.doc,.docx,.txt,.csv,.xlsx,application/pdf"
        className="hidden"
        onChange={(e) => void handleSelectFile(e, 'doc')}
      />

      {/* Avatar Photo Lightbox */}
      <MemberPhotoLightbox
        isOpen={photoLightboxOpen}
        name={interlocutorName}
        subtitle={interlocutorRoleLine}
        avatarUrl={interlocutorAvatar}
        onClose={() => setPhotoLightboxOpen(false)}
      />

      {/* Shared Photo Zoom Lightbox */}
      {mediaLightbox && (
        <div
          className="fixed inset-0 z-50 bg-black/90 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setMediaLightbox(null)}
        >
          <div className="max-w-3xl w-full space-y-3" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between text-white">
              <p className="text-sm font-semibold truncate pr-4">{mediaLightbox.title}</p>
              <button
                type="button"
                onClick={() => setMediaLightbox(null)}
                aria-label="Cerrar vista previa"
                className="w-10 h-10 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <img
              src={mediaLightbox.url}
              alt={mediaLightbox.title}
              className="w-full max-h-[78vh] object-contain rounded-2xl border border-white/15 bg-[#06080D]"
            />
          </div>
        </div>
      )}

      {/* Interlocutor Profile Modal */}
      {showProfileModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowProfileModal(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl bg-[#0D1119] border border-white/12 p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3.5 min-w-0">
                <MemberAvatar
                  name={interlocutorName}
                  avatarUrl={interlocutorAvatar}
                  size="lg"
                  accent="blue"
                />
                <div className="min-w-0">
                  <h4 className="font-display text-lg font-bold text-white truncate">
                    {interlocutorName}
                  </h4>
                  <p className="text-xs text-[#33C1FF] truncate">
                    {viewerRole === 'member'
                      ? coach.role
                      : interlocutorSubtitle || 'Socio FitnessDreams'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowProfileModal(false)}
                aria-label="Cerrar perfil"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="rounded-xl bg-[#06080D] border border-white/8 p-3.5 space-y-2 text-xs">
              <div className="flex items-center justify-between text-slate-400">
                <span>Estado</span>
                <span className="text-white font-medium flex items-center gap-1.5">
                  <span
                    className={`w-2 h-2 rounded-full ${
                      isInterlocutorOnline ? 'bg-emerald-400' : 'bg-slate-500'
                    }`}
                  />
                  {interlocutorRoleLine}
                </span>
              </div>
              {viewerRole === 'member' && (
                <div className="flex items-center justify-between text-slate-400 pt-1.5 border-t border-white/6">
                  <span>Especialidad</span>
                  <span className="text-slate-200 text-right max-w-[65%]">{coach.specialty}</span>
                </div>
              )}
              <div className="flex items-center justify-between text-slate-400 pt-1.5 border-t border-white/6">
                <span>Mensajes en este hilo</span>
                <span className="font-mono tabular-nums text-white">{threadMessages.length}</span>
              </div>
              {!isReceptionChat && (
                <div className="flex items-center justify-between text-slate-400 pt-1.5 border-t border-white/6">
                  <span>Rutinas compartidas</span>
                  <span className="font-mono tabular-nums text-white">
                    {sharedRoutinesInThread.length}
                  </span>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Shared Routines Drawer / Modal */}
      {showSharedRoutinesModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowSharedRoutinesModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] rounded-2xl bg-[#0D1119] border border-white/12 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <div>
                <h4 className="font-display text-base font-bold text-white">
                  Rutinas compartidas
                </h4>
                <p className="text-xs text-slate-400">
                  {sharedRoutinesInThread.length}{' '}
                  {sharedRoutinesInThread.length === 1
                    ? 'rutina disponible'
                    : 'rutinas disponibles'}{' '}
                  en este canal
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowSharedRoutinesModal(false)}
                aria-label="Cerrar rutinas compartidas"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5">
              {sharedRoutinesInThread.length === 0 ? (
                <div className="py-10 text-center space-y-2">
                  <Dumbbell className="w-7 h-7 text-slate-500 mx-auto" />
                  <p className="text-sm font-medium text-white">Sin rutinas compartidas aún</p>
                  <p className="text-xs text-slate-400 max-w-xs mx-auto">
                    {viewerRole === 'coach'
                      ? 'Usa el botón Rutina en el chat para enviar un entrenamiento interactivo.'
                      : 'Cuando tu coach comparta una rutina contigo aparecerá aquí lista para abrir.'}
                  </p>
                </div>
              ) : (
                sharedRoutinesInThread.map((item) => {
                  const sv = statusVisual(item.status);
                  const videoCount = countRoutineVideos(item.routine);
                  return (
                    <div
                      key={item.id}
                      className="rounded-xl bg-[#121722] border border-white/8 p-3.5 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 space-y-1">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="font-display text-sm font-bold text-white truncate">
                            {item.title}
                          </p>
                          <RoutineVideoSymbol count={videoCount} compact />
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {item.muscleFocus} ·{' '}
                          <span className="font-mono tabular-nums">{item.exerciseCount}</span>{' '}
                          ejercicios · {item.sentDate}
                        </p>
                        <div className="flex items-center gap-1.5 text-[11px]">
                          <span className={`w-1.5 h-1.5 rounded-full ${sv.dot}`} />
                          <span className={`font-medium ${sv.text}`}>{item.status}</span>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setShowSharedRoutinesModal(false);
                          setInspectedRoutine({
                            routine: item.routine,
                            fallbackTitle: item.title,
                            fallbackFocus: item.muscleFocus,
                            fallbackExercisesCount: item.exerciseCount,
                            sentDate: item.sentDate,
                            status: item.status,
                          });
                        }}
                        className="min-h-[38px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold shrink-0 cursor-pointer transition-colors"
                      >
                        Abrir rutina
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Coach Real Routine Picker Modal */}
      {showRoutinePickerModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowRoutinePickerModal(false)}
        >
          <div
            className="w-full max-w-lg max-h-[82vh] rounded-2xl bg-[#0D1119] border border-white/12 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between gap-3">
              <div>
                <h4 className="font-display text-base font-bold text-white">
                  Enviar rutina a {memberName}
                </h4>
                <p className="text-xs text-slate-400">
                  Selecciona una rutina real para enviarla como tarjeta interactiva
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowRoutinePickerModal(false)}
                aria-label="Cerrar selector de rutinas"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 pt-3 pb-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={routinePickerSearch}
                  onChange={(e) => setRoutinePickerSearch(e.target.value)}
                  placeholder="Buscar por nombre, objetivo o grupo muscular..."
                  className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#06080D] border border-white/10 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
                />
              </div>
            </div>

            <div className="p-4 pt-2 overflow-y-auto space-y-2.5">
              {filteredPickerRoutines.length === 0 ? (
                <p className="text-xs text-slate-400 text-center py-8">
                  No se encontraron rutinas con ese filtro.
                </p>
              ) : (
                filteredPickerRoutines.map((routine) => {
                  const focus = deriveRoutineMuscleFocus(routine);
                  const cover = resolveRoutineCoverImage(routine);
                  const videoCount = countRoutineVideos(routine);
                  return (
                    <div
                      key={routine.id}
                      className="rounded-xl bg-[#121722] border border-white/8 hover:border-[#00A8FF]/45 p-3 flex items-center gap-3 transition-colors"
                    >
                      <img
                        src={cover}
                        alt={routine.title}
                        className="w-14 h-14 rounded-xl object-cover bg-[#06080D] border border-white/10 shrink-0"
                      />
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 min-w-0">
                          <p className="font-display text-sm font-bold text-white truncate">
                            {routine.title}
                          </p>
                          <RoutineVideoSymbol count={videoCount} compact />
                        </div>
                        <p className="text-xs text-slate-400 truncate">
                          {focus} ·{' '}
                          <span className="font-mono tabular-nums">
                            {routine.exercises.length}
                          </span>{' '}
                          ejercicios
                        </p>
                        <p className="text-[11px] text-slate-500 truncate mt-0.5">
                          {routine.dayLabel} · {routine.goal}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={isSending}
                        onClick={() => void handleSendRoutineInChat(routine)}
                        className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-60 transition-colors"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Enviar
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* Member Completed Workouts Picker Modal */}
      {showCompletedPickerModal && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setShowCompletedPickerModal(false)}
        >
          <div
            className="w-full max-w-md max-h-[78vh] rounded-2xl bg-[#0D1119] border border-white/12 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-5 py-4 border-b border-white/8 flex items-center justify-between">
              <div>
                <h4 className="font-display text-base font-bold text-white">
                  Compartir entreno completado
                </h4>
                <p className="text-xs text-slate-400">
                  Envía tu resumen real de sesión a {interlocutorName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowCompletedPickerModal(false)}
                aria-label="Cerrar selector de entrenamientos"
                className="w-9 h-9 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 overflow-y-auto space-y-2.5">
              {completedWorkouts.slice(0, 12).map((workout) => (
                <div
                  key={workout.id}
                  className="rounded-xl bg-[#121722] border border-white/8 p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="font-display text-sm font-bold text-white truncate">
                      {workout.title}
                    </p>
                    <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                      {workout.dateLabel} · {workout.durationMin} min ·{' '}
                      {Math.round(workout.totalVolumeKg)} kg
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleShareCompletedWorkout(workout)}
                    className="min-h-[38px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold shrink-0 cursor-pointer"
                  >
                    Enviar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Full Routine Detail Viewer Modal */}
      {inspectedRoutine && (
        <div
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setInspectedRoutine(null)}
        >
          <div
            className="w-full max-w-xl max-h-[86vh] rounded-2xl bg-[#0D1119] border border-white/12 flex flex-col overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative h-36 bg-[#06080D] overflow-hidden shrink-0">
              <img
                src={
                  inspectedRoutine.routine
                    ? resolveRoutineCoverImage(inspectedRoutine.routine)
                    : coach.avatarUrl
                }
                alt={inspectedRoutine.fallbackTitle}
                className="w-full h-full object-cover opacity-55"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0D1119] via-[#0D1119]/65 to-transparent" />
              <button
                type="button"
                onClick={() => setInspectedRoutine(null)}
                aria-label="Cerrar rutina"
                className="absolute top-3 right-3 w-9 h-9 rounded-xl bg-black/60 hover:bg-black/80 border border-white/15 flex items-center justify-center text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-5 right-5">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <span
                    className={`w-2 h-2 rounded-full ${statusVisual(inspectedRoutine.status).dot}`}
                  />
                  <span className={`font-semibold ${statusVisual(inspectedRoutine.status).text}`}>
                    {inspectedRoutine.status}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span>{inspectedRoutine.fallbackFocus}</span>
                  <span className="text-slate-500">·</span>
                  <span>{inspectedRoutine.sentDate}</span>
                </div>
                <h4 className="font-display text-xl font-bold text-white mt-0.5 truncate">
                  {inspectedRoutine.routine?.title || inspectedRoutine.fallbackTitle}
                </h4>
              </div>
            </div>

            <div className="p-5 overflow-y-auto space-y-3 flex-1">
              {inspectedRoutine.routine?.coachMessage && (
                <div className="rounded-xl bg-[#121722] border border-white/8 p-3 text-xs text-slate-300 leading-relaxed">
                  {inspectedRoutine.routine.coachMessage}
                </div>
              )}

              {inspectedRoutine.routine ? (
                <div className="space-y-2">
                  {inspectedRoutine.routine.exercises.map((ex, idx) => {
                    const machine = getMachineByCode(ex.machineCode);
                    const toroVideo = getExerciseVideoByCode(ex.machineCode);
                    const exTitle = ex.exerciseName || machine?.name || ex.machineCode;
                    return (
                      <div
                        key={`${ex.machineCode}-${idx}`}
                        className="rounded-xl bg-[#06080D] border border-white/8 p-3 flex items-center justify-between gap-3"
                      >
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-semibold text-white truncate">
                            <span className="font-mono text-[#33C1FF] mr-1.5">
                              {String(idx + 1).padStart(2, '0')}
                            </span>
                            {exTitle}
                          </p>
                          <p className="text-xs text-slate-400 mt-0.5">
                            {machine?.muscleGroup || ex.muscleGroup || 'Fuerza'}
                            {ex.note ? ` · ${ex.note}` : ''}
                          </p>
                        </div>
                        <div className="flex items-center gap-2.5 shrink-0">
                          <div className="text-right font-mono tabular-nums">
                            <p className="text-xs font-bold text-white">
                              {ex.targetSets} × {ex.targetReps}
                            </p>
                            <p className="text-[11px] text-slate-400">
                              {ex.suggestedWeightKg > 0 ? `${ex.suggestedWeightKg} kg · ` : ''}
                              {ex.restSeconds}s
                            </p>
                          </div>
                          {toroVideo && (
                            <ExerciseVideoInlineBadgeButton
                              video={toroVideo}
                              compact
                              onPlay={() =>
                                setActiveExerciseVideo({
                                  video: toroVideo,
                                  prescribed: {
                                    setsLabel: `${ex.targetSets} × ${ex.targetReps}`,
                                    weightLabel:
                                      ex.suggestedWeightKg > 0
                                        ? `${ex.suggestedWeightKg} kg`
                                        : undefined,
                                    restLabel: `${ex.restSeconds}s`,
                                    coachName:
                                      inspectedRoutine.routine?.coachName || coach.name,
                                    coachNote:
                                      ex.note || inspectedRoutine.routine?.coachMessage,
                                  },
                                })
                              }
                            />
                          )}
                        </div>
                      </div>
                    );
                  })}

                  {inspectedRoutine.routine.cardioBlock &&
                    inspectedRoutine.routine.cardioBlock.enabled && (
                      <div className="rounded-xl bg-[#121722] border border-[#00A8FF]/25 p-3 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-xs font-semibold text-[#33C1FF]">Bloque Cardio</p>
                          <p className="text-sm font-bold text-white truncate">
                            {getMachineByCode(inspectedRoutine.routine.cardioBlock.machineCode)
                              ?.name ||
                              inspectedRoutine.routine.cardioBlock.machineName ||
                              inspectedRoutine.routine.cardioBlock.machineCode}
                          </p>
                        </div>
                        <p className="text-xs font-mono tabular-nums text-slate-200 shrink-0">
                          {inspectedRoutine.routine.cardioBlock.durationMin} min
                          {inspectedRoutine.routine.cardioBlock.intensityLabel
                            ? ` · ${inspectedRoutine.routine.cardioBlock.intensityLabel}`
                            : ''}
                        </p>
                      </div>
                    )}
                </div>
              ) : (
                <div className="rounded-xl bg-[#06080D] border border-white/8 p-4 text-xs text-slate-300">
                  Esta rutina contiene{' '}
                  <span className="font-mono font-bold text-white">
                    {inspectedRoutine.fallbackExercisesCount}
                  </span>{' '}
                  ejercicios enfocados en {inspectedRoutine.fallbackFocus}.
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-white/8 bg-[#0A0E16] flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setInspectedRoutine(null)}
                className="min-h-[42px] px-4 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cerrar
              </button>
              {viewerRole === 'member' && inspectedRoutine.routine && onOpenRoutineAction && (
                <button
                  type="button"
                  onClick={() => {
                    const target = inspectedRoutine.routine!;
                    setInspectedRoutine(null);
                    onOpenRoutineAction(target);
                  }}
                  className="min-h-[42px] px-5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
                >
                  <Dumbbell className="w-4 h-4" />
                  Iniciar entreno
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ==================== CONVERSATION HEADER ==================== */}
      <div className="px-3.5 sm:px-5 py-3 border-b border-white/8 bg-[#0D1119] flex items-center justify-between gap-2.5 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          {onBackMobile && (
            <button
              type="button"
              onClick={onBackMobile}
              aria-label="Volver a conversaciones"
              className="lg:hidden w-10 h-10 -ml-1 rounded-xl bg-white/5 hover:bg-white/10 flex items-center justify-center text-slate-200 hover:text-white shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>
          )}

          <div className="relative shrink-0">
            <MemberAvatar
              name={interlocutorName}
              avatarUrl={interlocutorAvatar}
              size="md"
              accent="blue"
              onClick={() => setPhotoLightboxOpen(true)}
              title={`Ampliar foto de ${interlocutorName}`}
            />
            {isInterlocutorOnline && (
              <span
                className="w-2.5 h-2.5 rounded-full bg-emerald-400 ring-2 ring-[#0D1119] absolute -bottom-0.5 -right-0.5"
                title="En línea"
              />
            )}
          </div>

          <div className="min-w-0">
            <h3 className="font-display text-sm sm:text-base font-bold text-white truncate leading-tight">
              {interlocutorName}
            </h3>
            <p className="text-[11px] sm:text-xs text-slate-400 truncate mt-0.5 flex items-center gap-1.5">
              {isInterlocutorOnline && (
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shrink-0" />
              )}
              <span className="truncate">{interlocutorRoleLine}</span>
            </p>
          </div>
        </div>

        {/* Header Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          {!isReceptionChat && (
            <button
              type="button"
              onClick={() => setShowSharedRoutinesModal(true)}
              className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-[#141A26] hover:bg-[#1A2233] border border-white/10 text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Ver rutinas compartidas"
            >
              <ClipboardList className="w-3.5 h-3.5 text-[#33C1FF]" />
              <span className="hidden sm:inline">Rutinas</span>
              {sharedRoutinesInThread.length > 0 && (
                <span className="font-mono tabular-nums text-[11px] text-[#33C1FF]">
                  {sharedRoutinesInThread.length}
                </span>
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (onOpenProfile) {
                onOpenProfile();
              } else {
                setShowProfileModal(true);
              }
            }}
            className="min-h-[38px] px-2.5 sm:px-3 rounded-xl bg-[#141A26] hover:bg-[#1A2233] border border-white/10 text-xs font-semibold text-slate-200 hover:text-white flex items-center gap-1.5 cursor-pointer transition-colors"
            title={`Ver perfil de ${interlocutorName}`}
          >
            <User className="w-3.5 h-3.5 text-slate-300" />
            <span className="hidden sm:inline">Perfil</span>
          </button>

          {viewerRole === 'coach' &&
            onRequestNotificationPermission &&
            notificationPermission !== 'unsupported' &&
            notificationPermission !== 'granted' && (
              <button
                type="button"
                onClick={() => void onRequestNotificationPermission()}
                title={
                  notificationPermission === 'denied'
                    ? 'Notificaciones bloqueadas en el navegador'
                    : 'Activar avisos de nuevos mensajes'
                }
                className="w-9 h-9 rounded-xl bg-[#141A26] hover:border-[#00A8FF]/50 border border-white/10 flex items-center justify-center text-[#33C1FF] cursor-pointer"
              >
                {notificationPermission === 'denied' ? (
                  <BellOff className="w-4 h-4 text-rose-400" />
                ) : (
                  <Bell className="w-4 h-4" />
                )}
              </button>
            )}

          {viewerRole === 'coach' &&
            notificationPermission === 'granted' &&
            onTestNotification && (
              <button
                type="button"
                onClick={() => void onTestNotification()}
                title="Avisos activos · Pulsar para probar"
                className="w-9 h-9 rounded-xl bg-[#141A26] border border-emerald-500/30 flex items-center justify-center text-emerald-400 hover:text-emerald-300 cursor-pointer"
              >
                <Bell className="w-4 h-4" />
              </button>
            )}
        </div>
      </div>

      {/* Offline Prompt (only when disconnected) */}
      {isCloudConnected === false && (
        <div className="px-4 py-2 border-b border-amber-500/20 bg-amber-950/25 text-xs text-amber-100 flex items-center justify-between gap-2 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <CloudOff className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            <span className="truncate">
              {cloudStatusHint ||
                'Modo local: conecta tu cuenta Google para sincronizar mensajes en directo.'}
            </span>
          </div>
          {onConnectGoogle && (
            <button
              type="button"
              onClick={() => void onConnectGoogle()}
              className="min-h-[30px] px-2.5 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-[11px] font-bold shrink-0 cursor-pointer"
            >
              Conectar
            </button>
          )}
        </div>
      )}

      {/* ==================== MESSAGES FEED ==================== */}
      <div className="relative flex-1 min-h-0 flex flex-col">
        <div
          ref={feedScrollRef}
          onScroll={handleFeedScroll}
          className={`flex-1 px-3.5 sm:px-5 py-4 space-y-2.5 overflow-y-auto bg-[#06080D] ${
            fillHeight
              ? 'min-h-[320px] max-h-[60vh] lg:max-h-[560px]'
              : compact
                ? 'max-h-[320px]'
                : 'min-h-[300px] max-h-[460px]'
          }`}
          aria-live="polite"
        >
          {hiddenMessagesCount > 0 && (
            <div className="flex justify-center pb-2">
              <button
                type="button"
                onClick={handleLoadEarlierMessages}
                className="min-h-[34px] px-3.5 rounded-xl bg-[#121722] hover:bg-[#192030] border border-white/10 text-[11px] font-semibold text-slate-300 hover:text-white cursor-pointer transition-colors"
              >
                Cargar mensajes anteriores ({hiddenMessagesCount})
              </button>
            </div>
          )}

          {threadMessages.length === 0 ? (
            <div className="py-12 px-4 text-center space-y-2.5">
              <div className="w-12 h-12 rounded-2xl bg-[#121722] border border-white/10 flex items-center justify-center mx-auto">
                <Dumbbell className="w-5 h-5 text-[#33C1FF]" />
              </div>
              <p className="font-display text-base font-bold text-white">
                Inicia la conversación con {interlocutorName}
              </p>
              <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
                {isReceptionChat
                  ? 'Consulta cuotas, horarios, taquillas o cualquier incidencia del club por texto o nota de voz.'
                  : viewerRole === 'coach'
                    ? 'Envía indicaciones, notas de voz, fotos técnicas o comparte una rutina interactiva directamente desde el chat.'
                    : 'Resuelve dudas técnicas, comparte vídeos de ejecución o recibe tus rutinas directamente de tu entrenador.'}
              </p>
            </div>
          ) : (
            timelineItems.map((item) => {
              if (item.type === 'date-separator') {
                return (
                  <div
                    key={item.key}
                    className="flex items-center justify-center py-2 select-none"
                  >
                    <span className="text-[11px] font-medium text-slate-400 px-3 py-1 rounded-full bg-[#0D1119] border border-white/6">
                      {item.dateLabel}
                    </span>
                  </div>
                );
              }

              const msg = item.message!;
              const msgIndex = threadMessages.findIndex((m) => m.id === msg.id);
              const isMine = msg.senderRole === viewerRole;
              const isPlaying = playingMsgId === msg.id;
              const parsed = parseRichChatText(msg.text);
              const clockTime = extractShortClockFromTimestamp(msg.timestampLabel);
              const readState = isMine
                ? resolveOutgoingReadState({
                    messages: threadMessages,
                    msgIndex,
                    viewerRole,
                    isCloudConnected,
                  })
                : null;

              const bubbleAvatarUrl =
                msg.senderRole === 'coach'
                  ? msg.senderAvatar || coach.avatarUrl
                  : msg.senderAvatar || memberAvatar;
              const bubbleSenderName =
                msg.senderRole === 'coach'
                  ? isReceptionChat
                    ? coach.name
                    : `Coach ${coach.name}`
                  : msg.senderName || memberName;

              const matchedRoutine = parsed.routineCard
                ? routineById.get(parsed.routineCard.routineId) ||
                  availableRoutines.find(
                    (r) =>
                      r.title.trim().toLowerCase() ===
                      parsed.routineCard!.title.trim().toLowerCase()
                  )
                : undefined;

              const routineStatus = parsed.routineCard
                ? resolveRoutineExecutionStatus({
                    routineId: parsed.routineCard.routineId,
                    routineTitle: parsed.routineCard.title,
                    activeWorkoutTitle,
                    activeExercises,
                    completedWorkouts,
                  })
                : null;

              const routineCover = matchedRoutine
                ? resolveRoutineCoverImage(matchedRoutine)
                : coach.avatarUrl;

              const captionText =
                msg.audioLabel || (msg.kind === 'audio' ? parsed.bodyText : undefined);

              return (
                <div
                  key={msg.id}
                  className={`group flex items-end gap-2 ${
                    isMine ? 'flex-row-reverse' : 'flex-row'
                  } motion-safe:animate-[fadeIn_160ms_ease-out]`}
                >
                  {!isMine && (
                    <MemberAvatar
                      name={bubbleSenderName}
                      avatarUrl={bubbleAvatarUrl}
                      size="xs"
                      accent={msg.senderRole === 'coach' ? 'blue' : 'gold'}
                      onClick={() => setPhotoLightboxOpen(true)}
                      title={bubbleSenderName}
                    />
                  )}

                  <div
                    className={`relative max-w-[86%] sm:max-w-[76%] space-y-2 ${
                      parsed.routineCard
                        ? 'w-full sm:w-[336px] rounded-2xl p-2.5 border'
                        : 'px-3.5 py-2.5 border'
                    } ${
                      isMine
                        ? 'bg-[#0B2A4A] border-[#00A8FF]/35 text-white rounded-2xl rounded-br-sm'
                        : 'bg-[#141A26] border-white/8 text-slate-100 rounded-2xl rounded-bl-sm'
                    }`}
                  >
                    {/* Quoted Reply Reference */}
                    {parsed.replyTo && (
                      <div
                        className={`rounded-xl px-2.5 py-1.5 text-[11px] border ${
                          isMine
                            ? 'bg-[#06182C]/80 border-[#00A8FF]/25'
                            : 'bg-[#0B0F17] border-white/10'
                        }`}
                      >
                        <p className="font-semibold text-[#33C1FF] truncate">
                          {parsed.replyTo.senderName}
                        </p>
                        <p className="text-slate-300 truncate">{parsed.replyTo.excerpt}</p>
                      </div>
                    )}

                    {/* INTERACTIVE SPORTS ROUTINE CARD */}
                    {parsed.routineCard && routineStatus && (
                      <div className="rounded-xl overflow-hidden bg-[#0A0E16] border border-white/10">
                        <div className="relative h-28 bg-[#06080D] overflow-hidden">
                          <img
                            src={routineCover}
                            alt={parsed.routineCard.title}
                            className="w-full h-full object-cover opacity-70"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0E16] via-[#0A0E16]/45 to-transparent" />
                          <div className="absolute top-2.5 left-3 right-3 flex items-center justify-between gap-2 text-[11px]">
                            <div className="flex items-center gap-1.5 min-w-0">
                              <span className="font-mono uppercase tracking-wider text-[10px] font-bold text-[#33C1FF] bg-[#06080D]/80 px-2 py-0.5 rounded-md border border-[#00A8FF]/30">
                                Rutina
                              </span>
                              {countRoutineVideos(matchedRoutine) > 0 && (
                                <span className="bg-[#06080D]/85 px-2 py-0.5 rounded-md border border-[#00A8FF]/35 inline-flex items-center">
                                  <RoutineVideoSymbol
                                    count={countRoutineVideos(matchedRoutine)}
                                    compact
                                  />
                                </span>
                              )}
                            </div>
                            <span className="flex items-center gap-1.5 bg-[#06080D]/80 px-2 py-0.5 rounded-md border border-white/10 shrink-0">
                              <span
                                className={`w-1.5 h-1.5 rounded-full ${
                                  statusVisual(routineStatus).dot
                                }`}
                              />
                              <span
                                className={`font-semibold ${statusVisual(routineStatus).text}`}
                              >
                                {routineStatus}
                              </span>
                            </span>
                          </div>
                          <div className="absolute bottom-2.5 left-3 right-3">
                            <p className="font-display text-sm sm:text-base font-bold text-white leading-snug line-clamp-2">
                              {parsed.routineCard.title}
                            </p>
                          </div>
                        </div>

                        <div className="p-3 space-y-2.5">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-300">
                            <span className="truncate">{parsed.routineCard.muscleFocus}</span>
                            <span className="font-mono tabular-nums text-slate-400 shrink-0">
                              {matchedRoutine?.exercises.length ??
                                parsed.routineCard.exerciseCount}{' '}
                              ejercicios · {parsed.routineCard.sentDate}
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setInspectedRoutine({
                                  routine: matchedRoutine,
                                  fallbackTitle: parsed.routineCard!.title,
                                  fallbackFocus: parsed.routineCard!.muscleFocus,
                                  fallbackExercisesCount: parsed.routineCard!.exerciseCount,
                                  sentDate: parsed.routineCard!.sentDate,
                                  status: routineStatus,
                                })
                              }
                              className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <Dumbbell className="w-3.5 h-3.5" />
                              Abrir rutina
                            </button>
                            {viewerRole === 'member' &&
                              matchedRoutine &&
                              onOpenRoutineAction && (
                                <button
                                  type="button"
                                  onClick={() => onOpenRoutineAction(matchedRoutine)}
                                  className="min-h-[38px] px-3 rounded-xl bg-[#141A26] hover:bg-[#1D2638] border border-white/12 text-xs font-semibold text-white cursor-pointer transition-colors"
                                >
                                  Iniciar
                                </button>
                              )}
                          </div>
                        </div>
                      </div>
                    )}

                    {/* COMPLETED WORKOUT CARD */}
                    {parsed.workoutDoneCard && (
                      <div className="rounded-xl bg-[#0A0E16] border border-emerald-500/25 p-3 space-y-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                            <Trophy className="w-4 h-4" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-[10px] font-mono uppercase tracking-wider text-emerald-300 font-semibold">
                              Entrenamiento completado
                            </p>
                            <p className="font-display text-sm font-bold text-white truncate">
                              {parsed.workoutDoneCard.title}
                            </p>
                          </div>
                        </div>
                        <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-white/8 text-[11px] font-mono tabular-nums">
                          <div>
                            <p className="text-slate-500 text-[10px]">Duración</p>
                            <p className="text-white font-semibold">
                              {parsed.workoutDoneCard.durationMin} min
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-[10px]">Volumen</p>
                            <p className="text-white font-semibold">
                              {parsed.workoutDoneCard.volumeKg} kg
                            </p>
                          </div>
                          <div>
                            <p className="text-slate-500 text-[10px]">Bloques</p>
                            <p className="text-white font-semibold">
                              {parsed.workoutDoneCard.exercisesCount}
                            </p>
                          </div>
                        </div>
                      </div>
                    )}

                    {/* MEDIA PREVIEW */}
                    {parsed.mediaAttachment && (
                      <div className="space-y-1.5">
                        {parsed.mediaAttachment.mediaType === 'image' && msg.attachmentUrl ? (
                          <button
                            type="button"
                            onClick={() =>
                              setMediaLightbox({
                                url: msg.attachmentUrl!,
                                title: parsed.mediaAttachment!.fileName,
                              })
                            }
                            className="block w-full overflow-hidden rounded-xl border border-white/10 cursor-pointer"
                          >
                            <img
                              src={msg.attachmentUrl}
                              alt={parsed.mediaAttachment.fileName}
                              className="w-full max-h-60 object-cover hover:opacity-95 transition-opacity"
                            />
                          </button>
                        ) : parsed.mediaAttachment.mediaType === 'video' && msg.attachmentUrl ? (
                          <video
                            src={msg.attachmentUrl}
                            controls
                            playsInline
                            className="w-full max-h-60 rounded-xl bg-black border border-white/10"
                          />
                        ) : (
                          <div className="rounded-xl bg-[#0A0E16] border border-white/10 p-2.5 flex items-center justify-between gap-2.5">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <div className="w-9 h-9 rounded-lg bg-[#141A26] border border-white/10 flex items-center justify-center text-[#33C1FF] shrink-0">
                                {parsed.mediaAttachment.mediaType === 'image' ? (
                                  <ImageIcon className="w-4 h-4" />
                                ) : parsed.mediaAttachment.mediaType === 'video' ? (
                                  <Film className="w-4 h-4" />
                                ) : (
                                  <FileText className="w-4 h-4" />
                                )}
                              </div>
                              <div className="min-w-0">
                                <p className="text-xs font-semibold text-white truncate">
                                  {parsed.mediaAttachment.fileName}
                                </p>
                                <p className="text-[11px] font-mono tabular-nums text-slate-400">
                                  {parsed.mediaAttachment.sizeKb} KB
                                </p>
                              </div>
                            </div>
                            {msg.attachmentUrl && (
                              <a
                                href={msg.attachmentUrl}
                                download={parsed.mediaAttachment.fileName}
                                className="w-9 h-9 rounded-lg bg-[#141A26] hover:bg-[#00A8FF] text-slate-200 hover:text-[#04070D] flex items-center justify-center shrink-0 transition-colors"
                                title="Descargar archivo"
                              >
                                <Download className="w-4 h-4" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    )}

                    {/* TEXT BODY */}
                    {msg.kind === 'text' && parsed.bodyText && (
                      <p className="text-sm leading-relaxed text-white/95 whitespace-pre-wrap break-words">
                        {parsed.bodyText}
                      </p>
                    )}

                    {/* VOICE NOTE PLAYER */}
                    {msg.kind === 'audio' && (
                      <div className="space-y-1.5 pt-0.5 min-w-[200px]">
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() => playVoiceNote(msg)}
                            aria-label={
                              isPlaying
                                ? `Pausar audio de ${msg.senderName}`
                                : `Reproducir audio de ${msg.senderName}`
                            }
                            className="w-10 h-10 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] flex items-center justify-center shrink-0 cursor-pointer transition-colors"
                          >
                            {isPlaying ? (
                              <Pause className="w-4 h-4 fill-current" />
                            ) : (
                              <Play className="w-4 h-4 fill-current ml-0.5" />
                            )}
                          </button>

                          <div className="flex-1 min-w-[125px] space-y-1.5">
                            <div className="flex items-end gap-0.5 h-5" aria-hidden="true">
                              {WAVEFORM_BARS.map((height, idx) => {
                                const barPct = ((idx + 1) / WAVEFORM_BARS.length) * 100;
                                const activeBar = isPlaying && barPct <= playbackProgress;
                                return (
                                  <span
                                    key={idx}
                                    className={`flex-1 rounded-sm transition-colors ${
                                      activeBar ? 'bg-[#33C1FF]' : 'bg-white/25'
                                    }`}
                                    style={{ height: `${height}%` }}
                                  />
                                );
                              })}
                            </div>
                            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-300">
                              <span className="flex items-center gap-1">
                                <Volume2 className="w-3 h-3 text-[#33C1FF]" />
                                {isPlaying ? 'Reproduciendo' : 'Nota de voz'}
                              </span>
                              <span>{formatSecondsClock(msg.audioDurationSec ?? 5)}</span>
                            </div>
                          </div>
                        </div>
                        {captionText && (
                          <p className="text-xs text-slate-300 leading-snug">{captionText}</p>
                        )}
                      </div>
                    )}

                    {/* BUBBLE FOOTER */}
                    <div
                      className={`flex items-center gap-1.5 text-[10px] font-mono tabular-nums pt-0.5 ${
                        isMine ? 'justify-end text-sky-200/80' : 'justify-end text-slate-400'
                      }`}
                    >
                      <span>{clockTime}</span>
                      {isMine && readState && (
                        <span
                          title={
                            readState === 'leido'
                              ? 'Leído'
                              : readState === 'entregado'
                                ? 'Entregado'
                                : 'Enviado'
                          }
                          className="inline-flex items-center"
                        >
                          {readState === 'leido' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-[#33C1FF]" />
                          ) : readState === 'entregado' ? (
                            <CheckCheck className="w-3.5 h-3.5 text-slate-400" />
                          ) : (
                            <Check className="w-3.5 h-3.5 text-slate-400" />
                          )}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Quick Reply Action */}
                  <button
                    type="button"
                    onClick={() =>
                      setReplyTarget({
                        id: msg.id,
                        senderName: bubbleSenderName,
                        excerpt: formatMessageInboxPreview(msg),
                      })
                    }
                    aria-label={`Responder a mensaje de ${bubbleSenderName}`}
                    title="Responder a este mensaje"
                    className="w-8 h-8 rounded-lg bg-transparent hover:bg-white/8 text-slate-500 hover:text-slate-200 opacity-75 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 flex items-center justify-center shrink-0 cursor-pointer transition-opacity self-center"
                  >
                    <CornerUpLeft className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
          <div ref={threadEndRef} />
        </div>

        {/* Floating scroll-to-bottom button */}
        {(!isNearBottom || hasUnseenBelow) && threadMessages.length > 6 && (
          <button
            type="button"
            onClick={scrollToLatest}
            className="absolute bottom-3 right-4 z-20 min-h-[36px] px-3 rounded-full bg-[#0D1119]/95 hover:bg-[#141A26] border border-[#00A8FF]/45 text-xs font-semibold text-white shadow-lg flex items-center gap-1.5 cursor-pointer"
          >
            <ArrowDown className="w-3.5 h-3.5 text-[#33C1FF]" />
            {hasUnseenBelow ? 'Nuevos mensajes' : 'Ir al final'}
          </button>
        )}
      </div>

      {/* ==================== BOTTOM COMPOSER ==================== */}
      <div className="p-3 sm:p-3.5 border-t border-white/8 bg-[#0D1119] space-y-2.5 shrink-0">
        {replyTarget && (
          <div className="rounded-xl bg-[#121722] border border-[#00A8FF]/30 px-3 py-2 flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-[11px] font-semibold text-[#33C1FF] flex items-center gap-1.5">
                <CornerUpLeft className="w-3 h-3" />
                Respondiendo a {replyTarget.senderName}
              </p>
              <p className="text-xs text-slate-300 truncate">{replyTarget.excerpt}</p>
            </div>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              aria-label="Cancelar respuesta"
              className="w-7 h-7 rounded-lg hover:bg-white/10 text-slate-400 hover:text-white flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {pendingAttachment && (
          <div className="rounded-xl bg-[#121722] border border-white/12 p-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              {pendingAttachment.mediaType === 'image' ? (
                <img
                  src={pendingAttachment.dataUrl}
                  alt={pendingAttachment.fileName}
                  className="w-11 h-11 rounded-lg object-cover border border-white/10 shrink-0"
                />
              ) : (
                <div className="w-10 h-10 rounded-lg bg-[#06080D] border border-white/10 flex items-center justify-center text-[#33C1FF] shrink-0">
                  {pendingAttachment.mediaType === 'video' ? (
                    <Film className="w-4 h-4" />
                  ) : (
                    <FileText className="w-4 h-4" />
                  )}
                </div>
              )}
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white truncate">
                  {pendingAttachment.fileName}
                </p>
                <p className="text-[11px] font-mono tabular-nums text-slate-400">
                  Listo para enviar · {pendingAttachment.sizeKb} KB
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setPendingAttachment(null)}
              aria-label="Quitar archivo adjunto"
              className="w-8 h-8 rounded-lg hover:bg-white/10 text-slate-400 hover:text-rose-400 flex items-center justify-center shrink-0 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {isRecording && (
          <div
            role="status"
            className="rounded-xl bg-rose-950/45 border border-rose-500/40 p-2.5 flex flex-wrap items-center justify-between gap-2.5"
          >
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse shrink-0" />
              <div className="text-xs">
                <span className="font-bold text-white">Grabando audio · </span>
                <span className="font-mono tabular-nums text-rose-300">
                  {formatSecondsClock(recordingSec)} /{' '}
                  {formatSecondsClock(MAX_AUDIO_RECORDING_SECONDS)}
                </span>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleStopRecording}
                className="min-h-[36px] px-3 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
              >
                <Square className="w-3 h-3 fill-current" />
                Detener
              </button>
              <button
                type="button"
                onClick={handleCancelRecording}
                className="min-h-[36px] px-2.5 rounded-xl bg-[#06080D] text-slate-300 hover:text-white border border-white/10 text-xs cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}

        {pendingAudio && !isRecording && (
          <div className="rounded-xl bg-[#121722] border border-[#00A8FF]/35 p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    playAudioUrl('pending-preview', pendingAudio.audioUrl, pendingAudio.durationSec)
                  }
                  aria-label="Escuchar vista previa del audio"
                  className="w-8 h-8 rounded-lg bg-[#00A8FF] text-[#04070D] flex items-center justify-center cursor-pointer shrink-0"
                >
                  {playingMsgId === 'pending-preview' ? (
                    <Pause className="w-3.5 h-3.5 fill-current" />
                  ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" />
                  )}
                </button>
                <p className="text-xs font-semibold text-white">
                  Nota de voz ({formatSecondsClock(pendingAudio.durationSec)})
                </p>
              </div>
              <button
                type="button"
                onClick={handleCancelRecording}
                className="min-h-[32px] px-2 rounded-lg text-xs text-slate-400 hover:text-rose-400 flex items-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Descartar
              </button>
            </div>
            <div className="flex gap-2">
              <input
                type="text"
                value={audioCaption}
                onChange={(e) => setAudioCaption(e.target.value)}
                placeholder="Nota breve opcional..."
                className="flex-1 min-h-[38px] rounded-xl bg-[#06080D] border border-white/10 px-3 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
              />
              <button
                type="button"
                disabled={isSending}
                onClick={() => void handleSendPendingAudio()}
                className="min-h-[38px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
              >
                <Send className="w-3.5 h-3.5" />
                Enviar
              </button>
            </div>
          </div>
        )}

        {formError && (
          <div
            role="alert"
            className="rounded-xl bg-rose-950/50 border border-rose-500/35 px-3 py-2 text-xs text-rose-200 flex items-start gap-2"
          >
            <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
            <span className="flex-1">{formError}</span>
            <button
              type="button"
              onClick={() => setFormError(null)}
              aria-label="Cerrar aviso"
              className="text-rose-300 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {deliveryNotice && !formError && (
          <div
            role="status"
            className={`rounded-xl px-3 py-1.5 text-xs flex items-center gap-2 border ${
              deliveryNotice.tone === 'success'
                ? 'bg-emerald-950/35 border-emerald-500/25 text-emerald-200'
                : 'bg-amber-950/35 border-amber-500/25 text-amber-200'
            }`}
          >
            {deliveryNotice.tone === 'success' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
            ) : (
              <Clock className="w-3.5 h-3.5 text-amber-300 shrink-0" />
            )}
            <span>{deliveryNotice.text}</span>
          </div>
        )}

        {/* Main Input Bar */}
        <form onSubmit={(e) => void handleSendText(e)} className="flex items-center gap-2">
          <div className="relative shrink-0" ref={attachMenuRef}>
            <button
              type="button"
              disabled={isSending || isRecording}
              onClick={() => setAttachMenuOpen((prev) => !prev)}
              aria-label="Adjuntar archivo o rutina"
              aria-expanded={attachMenuOpen}
              className={`w-11 h-11 rounded-xl border flex items-center justify-center cursor-pointer transition-colors disabled:opacity-50 ${
                attachMenuOpen
                  ? 'bg-[#00A8FF] border-[#00A8FF] text-[#04070D]'
                  : 'bg-[#141A26] hover:border-[#00A8FF]/50 border-white/10 text-slate-200 hover:text-white'
              }`}
            >
              <Plus
                className={`w-5 h-5 transition-transform duration-150 ${
                  attachMenuOpen ? 'rotate-45' : ''
                }`}
              />
            </button>

            {attachMenuOpen && (
              <div className="absolute bottom-13 left-0 z-30 w-56 rounded-2xl bg-[#121722] border border-white/12 p-1.5 shadow-2xl space-y-0.5">
                {canSendRoutines && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setShowRoutinePickerModal(true);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl bg-[#00A8FF]/14 hover:bg-[#00A8FF]/22 text-left text-xs font-bold text-[#33C1FF] flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <Dumbbell className="w-4 h-4 shrink-0" />
                    Enviar rutina
                  </button>
                )}

                {canShareCompleted && (
                  <button
                    type="button"
                    onClick={() => {
                      setAttachMenuOpen(false);
                      setShowCompletedPickerModal(true);
                    }}
                    className="w-full min-h-[42px] px-3 rounded-xl hover:bg-white/6 text-left text-xs font-semibold text-emerald-300 flex items-center gap-2.5 cursor-pointer transition-colors"
                  >
                    <Trophy className="w-4 h-4 shrink-0" />
                    Compartir entreno
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => imageInputRef.current?.click()}
                  className="w-full min-h-[40px] px-3 rounded-xl hover:bg-white/6 text-left text-xs font-medium text-slate-200 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <ImageIcon className="w-4 h-4 text-[#33C1FF] shrink-0" />
                  Fotografía
                </button>

                <button
                  type="button"
                  onClick={() => videoInputRef.current?.click()}
                  className="w-full min-h-[40px] px-3 rounded-xl hover:bg-white/6 text-left text-xs font-medium text-slate-200 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <Film className="w-4 h-4 text-[#33C1FF] shrink-0" />
                  Vídeo breve
                </button>

                <button
                  type="button"
                  onClick={() => docInputRef.current?.click()}
                  className="w-full min-h-[40px] px-3 rounded-xl hover:bg-white/6 text-left text-xs font-medium text-slate-200 hover:text-white flex items-center gap-2.5 cursor-pointer transition-colors"
                >
                  <FileText className="w-4 h-4 text-[#33C1FF] shrink-0" />
                  Documento
                </button>
              </div>
            )}
          </div>

          {canSendRoutines && (
            <button
              type="button"
              disabled={isSending}
              onClick={() => setShowRoutinePickerModal(true)}
              className="min-h-[44px] px-3 rounded-xl bg-[#00A8FF]/14 hover:bg-[#00A8FF] border border-[#00A8FF]/40 text-[#33C1FF] hover:text-[#04070D] text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
              title="Enviar rutina de entrenamiento al chat"
            >
              <Dumbbell className="w-4 h-4 shrink-0" />
              <span className="hidden sm:inline">Rutina</span>
            </button>
          )}

          <input
            type="text"
            value={draftText}
            onChange={(e) => setDraftText(e.target.value)}
            aria-label={`Escribir mensaje a ${interlocutorName}`}
            placeholder={`Mensaje para ${interlocutorName}...`}
            className="flex-1 min-w-0 min-h-[44px] rounded-xl bg-[#06080D] border border-white/10 px-3.5 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-[#00A8FF]"
          />

          <button
            type="button"
            disabled={isSending}
            onClick={isRecording ? handleStopRecording : () => void handleStartRecording()}
            aria-label={isRecording ? 'Detener grabación' : 'Grabar nota de voz'}
            title={isRecording ? 'Detener grabación' : 'Grabar nota de voz'}
            className={`w-11 h-11 rounded-xl border flex items-center justify-center shrink-0 cursor-pointer transition-colors disabled:opacity-50 ${
              isRecording
                ? 'bg-rose-600 border-rose-500 text-white'
                : 'bg-[#141A26] hover:border-[#00A8FF]/50 border-white/10 text-slate-200 hover:text-[#33C1FF]'
            }`}
          >
            <Mic className="w-4 h-4" />
          </button>

          <button
            type="submit"
            disabled={isSending || (!draftText.trim() && !pendingAttachment)}
            aria-label="Enviar mensaje"
            className="min-h-[44px] px-3.5 sm:px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{isSending ? 'Enviando' : 'Enviar'}</span>
          </button>
        </form>
      </div>

      <ExerciseVideoModal
        video={activeExerciseVideo?.video ?? null}
        prescribed={activeExerciseVideo?.prescribed ?? null}
        onClose={() => setActiveExerciseVideo(null)}
      />
    </div>
  );
};
