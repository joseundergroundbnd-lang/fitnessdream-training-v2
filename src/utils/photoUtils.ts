/**
 * Client-side portrait photo compression & mobile QR camera bridge URL helpers.
 * Ensures every member photo stays safely under Firestore's 120,000 char avatarUrl cap.
 */

export const MAX_MEMBER_AVATAR_DATA_URL_CHARS = 110_000;
export const DEFAULT_AVATAR_DIMENSION = 320;

export function getMemberInitials(name: string): string {
  const parts = (name || '').trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] ?? ''}${parts[1][0] ?? ''}`.toUpperCase();
}

export function generatePhotoCaptureSessionId(): string {
  const rand = Math.random().toString(36).slice(2, 10);
  return `foto_${Date.now()}_${rand}`;
}

export function buildMobilePhotoCaptureUrl(
  baseOrigin: string,
  sessionId: string,
  memberName?: string
): string {
  const cleanOrigin = (baseOrigin || '').replace(/\/+$/, '');
  const params = new URLSearchParams();
  params.set('mode', 'foto');
  params.set('session', sessionId.trim());
  if (memberName && memberName.trim()) {
    params.set('name', memberName.trim().slice(0, 80));
  }
  return `${cleanOrigin}/?${params.toString()}`;
}

export function parseMobilePhotoCaptureParams(search: string): {
  isPhotoMode: boolean;
  sessionId: string | null;
  memberName: string;
} {
  const params = new URLSearchParams(search || '');
  const mode = params.get('mode');
  const session = params.get('session')?.trim() || null;
  const name = params.get('name')?.trim() || 'Nuevo Socio';
  return {
    isPhotoMode: mode === 'foto',
    sessionId: session,
    memberName: name,
  };
}

export function isValidAvatarDataUrl(value: string | undefined | null): boolean {
  if (!value || typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (trimmed.length > MAX_MEMBER_AVATAR_DATA_URL_CHARS + 10_000) return false;
  return (
    trimmed.startsWith('data:image/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/')
  );
}

function drawSquareCenterCrop(
  source: CanvasImageSource,
  sourceWidth: number,
  sourceHeight: number,
  targetDim: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = targetDim;
  canvas.height = targetDim;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('No se pudo inicializar el lienzo para procesar la foto.');
  }

  // Fill dark background in case of transparent PNG
  ctx.fillStyle = '#0B0F17';
  ctx.fillRect(0, 0, targetDim, targetDim);

  // Center-crop square with slight upper bias for portraits (faces are usually upper-center)
  const side = Math.min(sourceWidth, sourceHeight);
  const sx = Math.max(0, Math.floor((sourceWidth - side) / 2));
  const sy = Math.max(0, Math.floor((sourceHeight - side) * 0.25));

  ctx.drawImage(source, sx, sy, side, side, 0, 0, targetDim, targetDim);

  const qualities = [0.82, 0.72, 0.62, 0.5, 0.4];
  for (const q of qualities) {
    const dataUrl = canvas.toDataURL('image/jpeg', q);
    if (dataUrl.length <= MAX_MEMBER_AVATAR_DATA_URL_CHARS) {
      return dataUrl;
    }
  }

  // Fallback smaller dimension if image is extremely detailed
  const smallCanvas = document.createElement('canvas');
  smallCanvas.width = 220;
  smallCanvas.height = 220;
  const smallCtx = smallCanvas.getContext('2d');
  if (smallCtx) {
    smallCtx.drawImage(canvas, 0, 0, 220, 220);
    return smallCanvas.toDataURL('image/jpeg', 0.6);
  }
  return canvas.toDataURL('image/jpeg', 0.35);
}

export async function compressImageFileToAvatarDataUrl(
  file: Blob,
  targetDim: number = DEFAULT_AVATAR_DIMENSION
): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const result = drawSquareCenterCrop(
          img,
          img.naturalWidth || img.width || targetDim,
          img.naturalHeight || img.height || targetDim,
          targetDim
        );
        URL.revokeObjectURL(objectUrl);
        resolve(result);
      } catch (err) {
        URL.revokeObjectURL(objectUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}

export function captureVideoFrameToAvatarDataUrl(
  videoEl: HTMLVideoElement,
  targetDim: number = DEFAULT_AVATAR_DIMENSION
): string {
  const vw = videoEl.videoWidth;
  const vh = videoEl.videoHeight;
  if (!vw || !vh) {
    throw new Error('La cámara aún está iniciando. Espera un segundo e inténtalo de nuevo.');
  }
  return drawSquareCenterCrop(videoEl, vw, vh, targetDim);
}
