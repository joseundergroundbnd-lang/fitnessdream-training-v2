import type {
  ActiveExercise,
  CoachProfile,
  CoachRoutine,
  CompletedWorkout,
  DirectMessage,
} from '../types/gym';
import { getMachineByCode } from '../data/teljuCatalog';

export type ChatRoutineStatus = 'Pendiente' | 'Iniciada' | 'Completada';
export type ChatMediaType = 'image' | 'video' | 'doc';

export interface ParsedReplyRef {
  id: string;
  senderName: string;
  excerpt: string;
}

export interface ParsedRoutinePayload {
  routineId: string;
  title: string;
  muscleFocus: string;
  exerciseCount: number;
  sentDate: string;
}

export interface ParsedWorkoutDonePayload {
  routineId: string;
  title: string;
  durationMin: number;
  volumeKg: number;
  exercisesCount: number;
  dateIso: string;
}

export interface ParsedMediaPayload {
  mediaType: ChatMediaType;
  fileName: string;
  sizeKb: number;
}

export interface ParsedChatMessage {
  replyTo?: ParsedReplyRef;
  routineCard?: ParsedRoutinePayload;
  workoutDoneCard?: ParsedWorkoutDonePayload;
  mediaAttachment?: ParsedMediaPayload;
  bodyText: string;
}

export interface ChatTimelineItem {
  type: 'date-separator' | 'message';
  key: string;
  dateLabel?: string;
  message?: DirectMessage;
}

export interface MemberConversationItem {
  coach: CoachProfile;
  isReception: boolean;
  isOnDuty: boolean;
  totalCount: number;
  unreadCount: number;
  latestMessage?: DirectMessage;
  latestPreview: string;
  latestTimeLabel: string;
  latestOrder: number;
}

const READ_STATE_STORAGE_KEY = 'fd_chat_read_markers_v1';

function sanitizeToken(value: string, maxLen: number): string {
  return value
    .replace(/[\r\n|[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLen);
}

/**
 * Encodes optional structured chat features (reply quote, interactive routine card,
 * completed workout card, or attachment metadata) inside the existing `text` field
 * so 100% of Firestore security rules and legacy message history stay untouched.
 */
export function encodeRichChatText(params: {
  bodyText?: string;
  replyTo?: ParsedReplyRef | null;
  routineCard?: ParsedRoutinePayload | null;
  workoutDoneCard?: ParsedWorkoutDonePayload | null;
  mediaAttachment?: ParsedMediaPayload | null;
}): string {
  const lines: string[] = [];

  if (params.replyTo) {
    lines.push(
      `[[FD:REPLY|${sanitizeToken(params.replyTo.id, 48)}|${sanitizeToken(
        params.replyTo.senderName,
        40
      )}|${sanitizeToken(params.replyTo.excerpt, 90)}]]`
    );
  }

  if (params.routineCard) {
    lines.push(
      `[[FD:ROUTINE|${sanitizeToken(params.routineCard.routineId, 64)}|${sanitizeToken(
        params.routineCard.title,
        90
      )}|${sanitizeToken(params.routineCard.muscleFocus, 60)}|${Math.max(
        0,
        Math.round(params.routineCard.exerciseCount)
      )}|${sanitizeToken(params.routineCard.sentDate, 32)}]]`
    );
  }

  if (params.workoutDoneCard) {
    lines.push(
      `[[FD:WORKOUT_DONE|${sanitizeToken(params.workoutDoneCard.routineId, 64)}|${sanitizeToken(
        params.workoutDoneCard.title,
        90
      )}|${Math.max(1, Math.round(params.workoutDoneCard.durationMin))}|${Math.max(
        0,
        Math.round(params.workoutDoneCard.volumeKg)
      )}|${Math.max(0, Math.round(params.workoutDoneCard.exercisesCount))}|${sanitizeToken(
        params.workoutDoneCard.dateIso,
        24
      )}]]`
    );
  }

  if (params.mediaAttachment) {
    lines.push(
      `[[FD:MEDIA|${params.mediaAttachment.mediaType}|${sanitizeToken(
        params.mediaAttachment.fileName,
        80
      )}|${Math.max(1, Math.round(params.mediaAttachment.sizeKb))}]]`
    );
  }

  const cleanBody = (params.bodyText ?? '').trim();
  if (cleanBody) {
    lines.push(cleanBody);
  }

  return lines.join('\n').slice(0, 990);
}

/**
 * Decodes structured chat payloads while remaining 100% backwards-compatible
 * with all existing plain-text and voice messages.
 */
export function parseRichChatText(rawText?: string | null): ParsedChatMessage {
  if (!rawText) return { bodyText: '' };
  const lines = rawText.split('\n');
  let replyTo: ParsedReplyRef | undefined;
  let routineCard: ParsedRoutinePayload | undefined;
  let workoutDoneCard: ParsedWorkoutDonePayload | undefined;
  let mediaAttachment: ParsedMediaPayload | undefined;
  const bodyLines: string[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (trimmed.startsWith('[[FD:') && trimmed.endsWith(']]')) {
      const inner = trimmed.slice(5, -2);
      const parts = inner.split('|');
      const kind = parts[0];

      if (kind === 'REPLY' && parts.length >= 4) {
        replyTo = {
          id: parts[1] || '',
          senderName: parts[2] || 'Mensaje',
          excerpt: parts.slice(3).join('|') || '',
        };
        continue;
      }

      if (kind === 'ROUTINE' && parts.length >= 6) {
        routineCard = {
          routineId: parts[1] || '',
          title: parts[2] || 'Rutina personalizada',
          muscleFocus: parts[3] || 'Entrenamiento general',
          exerciseCount: Number(parts[4]) || 0,
          sentDate: parts[5] || 'Hoy',
        };
        continue;
      }

      if (kind === 'WORKOUT_DONE' && parts.length >= 7) {
        workoutDoneCard = {
          routineId: parts[1] || '',
          title: parts[2] || 'Entrenamiento completado',
          durationMin: Number(parts[3]) || 45,
          volumeKg: Number(parts[4]) || 0,
          exercisesCount: Number(parts[5]) || 0,
          dateIso: parts[6] || '',
        };
        continue;
      }

      if (kind === 'MEDIA' && parts.length >= 4) {
        const rawMedia = parts[1];
        const mediaType: ChatMediaType =
          rawMedia === 'image' || rawMedia === 'video' ? rawMedia : 'doc';
        mediaAttachment = {
          mediaType,
          fileName: parts[2] || 'archivo',
          sizeKb: Number(parts[3]) || 1,
        };
        continue;
      }
    }

    bodyLines.push(line);
  }

  return {
    replyTo,
    routineCard,
    workoutDoneCard,
    mediaAttachment,
    bodyText: bodyLines.join('\n').trim(),
  };
}

/**
 * Generates a human-friendly 1-line preview for inbox rows (never exposes raw tokens).
 */
export function formatMessageInboxPreview(msg?: DirectMessage | null): string {
  if (!msg) return 'Sin mensajes todavía';
  if (msg.kind === 'audio') {
    const dur = msg.audioDurationSec ?? 5;
    return `Nota de voz (${dur}s)`;
  }
  const parsed = parseRichChatText(msg.text);
  if (parsed.routineCard) {
    return `Rutina: ${parsed.routineCard.title}`;
  }
  if (parsed.workoutDoneCard) {
    return `Entreno completado: ${parsed.workoutDoneCard.title}`;
  }
  if (parsed.mediaAttachment) {
    const label =
      parsed.mediaAttachment.mediaType === 'image'
        ? 'Fotografía'
        : parsed.mediaAttachment.mediaType === 'video'
          ? 'Vídeo'
          : `Documento: ${parsed.mediaAttachment.fileName}`;
    return parsed.bodyText ? `${label} · ${parsed.bodyText}` : label;
  }
  return parsed.bodyText || 'Mensaje';
}

export function extractShortClockFromTimestamp(timestampLabel: string): string {
  const match = timestampLabel.match(/(\d{1,2}:\d{2})/);
  return match ? match[1] : timestampLabel;
}

export function extractDateGroupLabel(msg: DirectMessage): string {
  if (typeof msg.createdAtMs === 'number' && msg.createdAtMs > 0) {
    const d = new Date(msg.createdAtMs);
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const yest = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
    const msgKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
    if (msgKey === todayKey) return 'Hoy';
    if (msgKey === yestKey) return 'Ayer';
    return d.toLocaleDateString('es-ES', {
      day: 'numeric',
      month: 'short',
      year: d.getFullYear() !== now.getFullYear() ? 'numeric' : undefined,
    });
  }

  const raw = (msg.timestampLabel || '').trim();
  const commaIdx = raw.indexOf(',');
  if (commaIdx > 0) {
    return raw.slice(0, commaIdx).trim();
  }
  return 'Hoy';
}

export function buildChatTimeline(messages: DirectMessage[]): ChatTimelineItem[] {
  const items: ChatTimelineItem[] = [];
  let lastDateLabel = '';

  for (const msg of messages) {
    const dateLabel = extractDateGroupLabel(msg);
    if (dateLabel !== lastDateLabel) {
      items.push({
        type: 'date-separator',
        key: `sep_${dateLabel}_${msg.id}`,
        dateLabel,
      });
      lastDateLabel = dateLabel;
    }
    items.push({
      type: 'message',
      key: msg.id,
      message: msg,
    });
  }

  return items;
}

export function deriveRoutineMuscleFocus(routine: CoachRoutine): string {
  const groups = new Set<string>();
  for (const ex of routine.exercises) {
    const machine = getMachineByCode(ex.machineCode);
    if (machine?.muscleGroup) {
      groups.add(machine.muscleGroup);
    }
  }
  if (groups.size > 0) {
    return Array.from(groups).slice(0, 2).join(' · ');
  }
  if (routine.cardioBlock?.enabled) return 'Fuerza · Cardio';
  return routine.frequency || 'Plan personalizado';
}

export function resolveRoutineCoverImage(routine: CoachRoutine): string {
  const firstMachine = routine.exercises
    .map((ex) => getMachineByCode(ex.machineCode))
    .find((m): m is NonNullable<typeof m> => Boolean(m));

  if (firstMachine) {
    if (
      firstMachine.muscleGroup === 'Cuádriceps' ||
      firstMachine.muscleGroup === 'Glúteo / Femoral'
    ) {
      return '/src/assets/images/toro_zona_piernas_1796659144179.jpg';
    }
    if (
      firstMachine.muscleGroup === 'Pecho' ||
      firstMachine.muscleGroup === 'Hombro' ||
      firstMachine.muscleGroup === 'Brazos'
    ) {
      return '/src/assets/images/toro_avatar_mancuernas_1796163008018.jpg';
    }
    if (
      firstMachine.muscleGroup === 'Espalda' ||
      firstMachine.muscleGroup === 'Core / Funcional'
    ) {
      return '/src/assets/images/toro_zona_funcional_1796659143845.jpg';
    }
    if (firstMachine.trackingMode === 'cardio') {
      return '/src/assets/images/toro_zona_cardio_1796659143083.jpg';
    }
  }

  if (routine.cardioBlock?.enabled) {
    return '/src/assets/images/toro_zona_cardio_1796659143083.jpg';
  }
  return routine.coachAvatar || '/assets/aistudio/fitnessdreams-dosier-01-sala-pedestal_6a2951f0.jpg';
}

export function resolveRoutineExecutionStatus(params: {
  routineId: string;
  routineTitle: string;
  activeWorkoutTitle?: string;
  activeExercises?: ActiveExercise[];
  completedWorkouts?: Array<Pick<CompletedWorkout, 'title' | 'dateIso'>>;
}): ChatRoutineStatus {
  const { routineTitle, activeWorkoutTitle, activeExercises, completedWorkouts = [] } = params;
  const cleanTitle = routineTitle.trim().toLowerCase();

  const isCompleted = completedWorkouts.some((w) => {
    const wTitle = (w.title || '').trim().toLowerCase();
    return (
      wTitle.length > 0 &&
      (wTitle === cleanTitle || wTitle.includes(cleanTitle) || cleanTitle.includes(wTitle))
    );
  });
  if (isCompleted) return 'Completada';

  const cleanActive = (activeWorkoutTitle || '').trim().toLowerCase();
  if (
    cleanActive &&
    (activeExercises?.length ?? 0) > 0 &&
    (cleanActive === cleanTitle || cleanActive.includes(cleanTitle) || cleanTitle.includes(cleanActive))
  ) {
    return 'Iniciada';
  }

  return 'Pendiente';
}

export function resolveOutgoingReadState(params: {
  messages: DirectMessage[];
  msgIndex: number;
  viewerRole: 'member' | 'coach';
  isCloudConnected?: boolean;
}): 'enviado' | 'entregado' | 'leido' {
  const { messages, msgIndex, viewerRole, isCloudConnected } = params;
  for (let i = msgIndex + 1; i < messages.length; i += 1) {
    if (messages[i].senderRole !== viewerRole) {
      return 'leido';
    }
  }
  return isCloudConnected ? 'entregado' : 'enviado';
}

export function getChatReadKey(
  viewerRole: 'member' | 'coach',
  coachId: string,
  memberId: string
): string {
  return `${viewerRole}__${coachId}__${memberId}`;
}

export function loadChatReadMarkers(): Record<string, string> {
  if (typeof window === 'undefined') return {};
  try {
    const raw = window.localStorage.getItem(READ_STATE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, string>) : {};
  } catch {
    return {};
  }
}

export function saveChatReadMarker(
  viewerRole: 'member' | 'coach',
  coachId: string,
  memberId: string,
  lastMessageId: string
): Record<string, string> {
  const current = loadChatReadMarkers();
  const key = getChatReadKey(viewerRole, coachId, memberId);
  if (current[key] === lastMessageId) return current;
  const next = { ...current, [key]: lastMessageId };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(READ_STATE_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota issues
    }
  }
  return next;
}

export function countUnreadIncomingMessages(params: {
  threadMessages: DirectMessage[];
  viewerRole: 'member' | 'coach';
  lastReadMessageId?: string;
}): number {
  const { threadMessages, viewerRole, lastReadMessageId } = params;
  if (threadMessages.length === 0) return 0;

  let startIndex = 0;
  if (lastReadMessageId) {
    const foundIdx = threadMessages.findIndex((m) => m.id === lastReadMessageId);
    if (foundIdx >= 0) {
      startIndex = foundIdx + 1;
    }
  }

  let unread = 0;
  for (let i = startIndex; i < threadMessages.length; i += 1) {
    if (threadMessages[i].senderRole !== viewerRole) {
      unread += 1;
    } else {
      unread = 0;
    }
  }
  return unread;
}

export function buildMemberConversationList(params: {
  coaches: CoachProfile[];
  receptionProfile?: CoachProfile;
  directMessages: DirectMessage[];
  memberId?: string;
  onDutyCoachId?: string;
  readMarkers?: Record<string, string>;
}): MemberConversationItem[] {
  const {
    coaches,
    receptionProfile,
    directMessages,
    memberId = 'current-user',
    onDutyCoachId,
    readMarkers = {},
  } = params;

  const allProfiles: Array<{ coach: CoachProfile; isReception: boolean }> = [
    ...coaches.map((coach) => ({ coach, isReception: false })),
    ...(receptionProfile ? [{ coach: receptionProfile, isReception: true }] : []),
  ];

  const items: MemberConversationItem[] = allProfiles.map(({ coach, isReception }) => {
    const thread = directMessages.filter(
      (m) => m.coachId === coach.id && (m.memberId === memberId || m.memberId === 'current-user')
    );
    const latestMessage = thread[thread.length - 1];
    let latestOrder = -1;
    if (latestMessage) {
      latestOrder = directMessages.lastIndexOf(latestMessage);
    }
    const readKey = getChatReadKey('member', coach.id, memberId);
    const unreadCount = countUnreadIncomingMessages({
      threadMessages: thread,
      viewerRole: 'member',
      lastReadMessageId: readMarkers[readKey],
    });

    return {
      coach,
      isReception,
      isOnDuty: !isReception && Boolean(onDutyCoachId && coach.id === onDutyCoachId),
      totalCount: thread.length,
      unreadCount,
      latestMessage,
      latestPreview: latestMessage
        ? formatMessageInboxPreview(latestMessage)
        : isReception
          ? 'Cuotas, horarios y taquillas'
          : coach.specialty,
      latestTimeLabel: latestMessage
        ? extractShortClockFromTimestamp(latestMessage.timestampLabel)
        : '',
      latestOrder,
    };
  });

  return items.sort((a, b) => {
    if ((a.unreadCount > 0) !== (b.unreadCount > 0)) {
      return a.unreadCount > 0 ? -1 : 1;
    }
    if (a.latestOrder !== b.latestOrder) {
      return b.latestOrder - a.latestOrder;
    }
    if (a.isOnDuty !== b.isOnDuty) {
      return a.isOnDuty ? -1 : 1;
    }
    if (a.isReception !== b.isReception) {
      return a.isReception ? 1 : -1;
    }
    return 0;
  });
}

export async function compressChatImageFile(
  file: File,
  maxDimension = 960,
  maxChars = 290_000
): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen seleccionada.'));
    reader.onload = () => {
      const src = typeof reader.result === 'string' ? reader.result : '';
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(img.width, img.height, 1));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen en este dispositivo.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);

        let quality = 0.82;
        let dataUrl = canvas.toDataURL('image/jpeg', quality);
        while (dataUrl.length > maxChars && quality > 0.35) {
          quality -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', quality);
        }
        if (dataUrl.length > maxChars) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.max(1, Math.round(w * 0.65));
          smallCanvas.height = Math.max(1, Math.round(h * 0.65));
          const sctx = smallCanvas.getContext('2d');
          sctx?.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
          dataUrl = smallCanvas.toDataURL('image/jpeg', 0.68);
        }
        resolve({
          dataUrl,
          sizeKb: Math.max(1, Math.round(dataUrl.length / 1024)),
        });
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

export async function readChatBinaryFileAsDataUrl(
  file: File,
  maxChars = 330_000
): Promise<{ dataUrl: string; sizeKb: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('El archivo está vacío.'));
        return;
      }
      if (dataUrl.length > maxChars) {
        reject(
          new Error(
            `El archivo (${Math.round(dataUrl.length / 1024)} KB) supera el límite rápido en la nube (250 KB). Reduce su tamaño o duración e inténtalo de nuevo.`
          )
        );
        return;
      }
      resolve({
        dataUrl,
        sizeKb: Math.max(1, Math.round(dataUrl.length / 1024)),
      });
    };
    reader.readAsDataURL(file);
  });
}
