import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Expand,
  QrCode,
  RefreshCw,
  Smartphone,
  Upload,
  X,
} from 'lucide-react';
import {
  buildMobilePhotoCaptureUrl,
  captureVideoFrameToAvatarDataUrl,
  compressImageFileToAvatarDataUrl,
  generatePhotoCaptureSessionId,
  getMemberInitials,
  isValidAvatarDataUrl,
} from '../utils/photoUtils';
import {
  createPhotoCaptureSession,
  deletePhotoCaptureSession,
  subscribePhotoCaptureSession,
} from '../services/liveGymService';
import { RealQrCode } from './RealQrCode';

export interface MemberAvatarProps {
  name: string;
  avatarUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg' | 'xl';
  accent?: 'gold' | 'blue' | 'emerald';
  onClick?: (e: React.MouseEvent) => void;
  title?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<MemberAvatarProps['size']>, string> = {
  xs: 'w-7 h-7 text-[10px] rounded-lg',
  sm: 'w-9 h-9 text-xs rounded-xl',
  md: 'w-11 h-11 text-sm rounded-xl',
  lg: 'w-16 h-16 text-lg rounded-2xl',
  xl: 'w-24 h-24 text-2xl rounded-2xl',
};

const ACCENT_BORDER: Record<NonNullable<MemberAvatarProps['accent']>, string> = {
  gold: 'border-amber-400/50 bg-amber-400/12 text-amber-200',
  blue: 'border-[#00A8FF]/50 bg-[#00A8FF]/12 text-[#33C1FF]',
  emerald: 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200',
};

export const MemberAvatar: React.FC<MemberAvatarProps> = ({
  name,
  avatarUrl,
  size = 'sm',
  accent = 'gold',
  onClick,
  title,
  className = '',
}) => {
  const hasPhoto = isValidAvatarDataUrl(avatarUrl);
  const initials = getMemberInitials(name);
  const baseClass = `relative shrink-0 overflow-hidden border flex items-center justify-center font-black select-none ${
    SIZE_CLASSES[size]
  } ${ACCENT_BORDER[accent]} ${
    onClick ? 'cursor-pointer hover:ring-2 hover:ring-amber-400/80 transition-all group' : ''
  } ${className}`;

  const content = hasPhoto ? (
    <>
      <img
        src={avatarUrl as string}
        alt={`Foto de ${name}`}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover object-top"
      />
      {onClick && (size === 'md' || size === 'lg' || size === 'xl') && (
        <span className="absolute inset-0 bg-black/0 group-hover:bg-black/40 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100">
          <Expand className="w-4 h-4 text-white" />
        </span>
      )}
    </>
  ) : (
    <span>{initials}</span>
  );

  if (onClick) {
    return (
      <span
        role="button"
        tabIndex={0}
        onClick={(e) => {
          e.stopPropagation();
          onClick(e);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            e.stopPropagation();
            onClick(e as unknown as React.MouseEvent);
          }
        }}
        title={title || `Ver foto de ${name}`}
        aria-label={title || `Ampliar foto de ${name}`}
        className={baseClass}
      >
        {content}
      </span>
    );
  }

  return (
    <span title={title || name} className={baseClass}>
      {content}
    </span>
  );
};

export interface MemberPhotoLightboxProps {
  isOpen: boolean;
  name: string;
  alias?: string;
  memberCode?: string;
  subtitle?: string;
  avatarUrl?: string | null;
  onClose: () => void;
  onRequestChangePhoto?: () => void;
}

export const MemberPhotoLightbox: React.FC<MemberPhotoLightboxProps> = ({
  isOpen,
  name,
  alias,
  memberCode,
  subtitle,
  avatarUrl,
  onClose,
  onRequestChangePhoto,
}) => {
  if (!isOpen) return null;
  const hasPhoto = isValidAvatarDataUrl(avatarUrl);

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de ${name}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-sm rounded-2xl bg-[#0D121B] border border-amber-400/45 overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-white/10">
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">{name}</p>
            <p className="text-xs font-mono text-amber-300 truncate">
              {memberCode ? `${memberCode}` : ''}
              {alias ? ` · @${alias}` : ''}
              {subtitle ? ` · ${subtitle}` : ''}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar foto"
            className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 bg-[#06080D] flex items-center justify-center">
          {hasPhoto ? (
            <img
              src={avatarUrl as string}
              alt={`Foto ampliada de ${name}`}
              referrerPolicy="no-referrer"
              className="w-full max-h-[360px] aspect-square object-cover object-top rounded-2xl border border-amber-400/35"
            />
          ) : (
            <div className="w-60 h-60 rounded-2xl bg-amber-400/10 border border-amber-400/35 flex flex-col items-center justify-center gap-2 text-center p-4">
              <span className="text-5xl font-black text-amber-200">
                {getMemberInitials(name)}
              </span>
              <p className="text-xs text-slate-400">
                Este socio aún no tiene foto de cámara guardada.
              </p>
            </div>
          )}
        </div>

        <div className="px-4 py-3 border-t border-white/10 flex items-center justify-end gap-2">
          {onRequestChangePhoto && (
            <button
              type="button"
              onClick={() => {
                onClose();
                onRequestChangePhoto();
              }}
              className="min-h-[38px] px-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              <span>{hasPhoto ? 'Cambiar foto (Cámara / QR)' : 'Hacer foto (Cámara / QR)'}</span>
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 text-white text-xs font-semibold cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
};

export interface MemberPhotoCaptureModalProps {
  isOpen: boolean;
  memberName: string;
  currentPhotoUrl?: string | null;
  staffUid?: string | null;
  isCloudAdmin: boolean;
  onConfirmPhoto: (dataUrl: string) => void;
  onClose: () => void;
}

export const MemberPhotoCaptureModal: React.FC<MemberPhotoCaptureModalProps> = ({
  isOpen,
  memberName,
  currentPhotoUrl,
  staffUid,
  isCloudAdmin,
  onConfirmPhoto,
  onClose,
}) => {
  const [captureTab, setCaptureTab] = useState<'qr' | 'camera' | 'file'>('qr');
  const [previewDataUrl, setPreviewDataUrl] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Mobile QR bridge session state
  const [sessionId, setSessionId] = useState<string>('');
  const [qrStatus, setQrStatus] = useState<'idle' | 'creating' | 'waiting' | 'received' | 'offline'>('idle');
  const [copiedLink, setCopiedLink] = useState(false);

  // Direct webcam stream state
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [cameraActive, setCameraActive] = useState(false);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');

  const stopCameraStream = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  // Reset state whenever modal opens/closes
  useEffect(() => {
    if (!isOpen) {
      stopCameraStream();
      setPreviewDataUrl(null);
      setErrorMsg(null);
      setQrStatus('idle');
      return;
    }
    setPreviewDataUrl(isValidAvatarDataUrl(currentPhotoUrl) ? (currentPhotoUrl as string) : null);
    setErrorMsg(null);
    setCaptureTab(isCloudAdmin ? 'qr' : 'camera');
  }, [isOpen, currentPhotoUrl, isCloudAdmin]);

  // Create & listen to Firestore Mobile QR Photo Bridge session when on 'qr' tab
  useEffect(() => {
    if (!isOpen || captureTab !== 'qr') return;

    const newSessionId = generatePhotoCaptureSessionId();
    setSessionId(newSessionId);

    if (!isCloudAdmin || !staffUid) {
      setQrStatus('offline');
      return;
    }

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;
    setQrStatus('creating');
    setErrorMsg(null);

    void createPhotoCaptureSession({
      sessionId: newSessionId,
      memberName: memberName.trim() || 'Nuevo Socio',
      createdByUid: staffUid,
    })
      .then(() => {
        if (cancelled) return;
        setQrStatus('waiting');
        unsubscribe = subscribePhotoCaptureSession(
          newSessionId,
          (docData) => {
            if (cancelled || !docData) return;
            if (docData.status === 'uploaded' && docData.photoDataUrl) {
              setPreviewDataUrl(docData.photoDataUrl);
              setQrStatus('received');
            }
          },
          (err) => {
            if (!cancelled) {
              setErrorMsg(err.message || 'Error escuchando la foto desde el móvil.');
            }
          }
        );
      })
      .catch((err) => {
        if (!cancelled) {
          setQrStatus('offline');
          setErrorMsg(
            err instanceof Error
              ? err.message
              : 'No se pudo iniciar la sesión QR en la nube. Usa Cámara directa o Subir foto.'
          );
        }
      });

    return () => {
      cancelled = true;
      if (unsubscribe) unsubscribe();
      void deletePhotoCaptureSession(newSessionId);
    };
  }, [isOpen, captureTab, isCloudAdmin, staffUid, memberName]);

  // Manage live webcam stream when on 'camera' tab
  useEffect(() => {
    if (!isOpen || captureTab !== 'camera') {
      stopCameraStream();
      return;
    }
    let cancelled = false;
    const startCamera = async () => {
      setErrorMsg(null);
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setErrorMsg('Este navegador no permite cámara en directo. Usa el botón Subir / Cámara nativa.');
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode, width: { ideal: 640 }, height: { ideal: 640 } },
          audio: false,
        });
        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play().catch(() => {});
        }
        setCameraActive(true);
      } catch {
        if (!cancelled) {
          setErrorMsg(
            'No se pudo abrir la webcam del PC. Puedes usar el QR con la cámara de tu móvil o elegir una foto.'
          );
        }
      }
    };
    void startCamera();
    return () => {
      cancelled = true;
      stopCameraStream();
    };
  }, [isOpen, captureTab, facingMode]);

  if (!isOpen) return null;

  const publicOrigin =
    typeof window !== 'undefined' ? window.location.origin : 'https://fitnessdream-training.vercel.app';
  const mobileQrUrl = sessionId
    ? buildMobilePhotoCaptureUrl(publicOrigin, sessionId, memberName || 'Nuevo Socio')
    : '';

  const handleSnapWebcam = () => {
    if (!videoRef.current) return;
    try {
      setErrorMsg(null);
      const dataUrl = captureVideoFrameToAvatarDataUrl(videoRef.current, 320);
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo capturar la foto.');
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const dataUrl = await compressImageFileToAvatarDataUrl(file, 320);
      setPreviewDataUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleCopyMobileLink = async () => {
    if (!mobileQrUrl) return;
    try {
      await navigator.clipboard.writeText(mobileQrUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failures
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Foto de perfil para ${memberName || 'Nuevo Socio'}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-[#0D121B] border border-amber-400/45 overflow-hidden shadow-2xl max-h-[92vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5" />
              Foto del Socio · Cámara / QR Móvil
            </p>
            <h3 className="text-base font-bold text-white truncate mt-0.5">
              {memberName.trim() || 'Nuevo Socio'}
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar captura de foto"
            className="w-9 h-9 rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Mode Tabs */}
        <div className="px-5 pt-4 flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCaptureTab('qr')}
            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              captureTab === 'qr'
                ? 'bg-amber-400 text-[#04070D]'
                : 'bg-[#06080D] border border-white/12 text-slate-300 hover:border-amber-400/50'
            }`}
          >
            <QrCode className="w-3.5 h-3.5" />
            <span>QR Cámara Móvil</span>
          </button>
          <button
            type="button"
            onClick={() => setCaptureTab('camera')}
            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              captureTab === 'camera'
                ? 'bg-amber-400 text-[#04070D]'
                : 'bg-[#06080D] border border-white/12 text-slate-300 hover:border-amber-400/50'
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            <span>Cámara directa</span>
          </button>
          <button
            type="button"
            onClick={() => setCaptureTab('file')}
            className={`flex-1 min-h-[38px] px-3 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
              captureTab === 'file'
                ? 'bg-amber-400 text-[#04070D]'
                : 'bg-[#06080D] border border-white/12 text-slate-300 hover:border-amber-400/50'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Galería</span>
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {errorMsg && (
            <div
              role="alert"
              className="rounded-xl bg-rose-950/50 border border-rose-500/45 px-3.5 py-2.5 text-xs text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {captureTab === 'qr' && (
            <div className="rounded-2xl bg-[#06080D] border border-amber-400/30 p-4 space-y-3 text-center">
              <div className="flex items-center justify-center gap-2 text-xs font-bold text-amber-300">
                <Smartphone className="w-4 h-4" />
                <span>Escanea este QR con tu móvil para hacerle la foto</span>
              </div>

              {qrStatus === 'offline' ? (
                <div className="rounded-xl bg-amber-950/35 border border-amber-400/35 p-3 text-xs text-amber-200 space-y-1.5">
                  <p className="font-bold">Conecta Google Dirección para enviar fotos desde el móvil</p>
                  <p className="text-slate-300">
                    Para usar la cámara del móvil a distancia, inicia sesión arriba con la cuenta de
                    Dirección. Mientras tanto puedes usar «Cámara directa» o «Galería».
                  </p>
                </div>
              ) : (
                <>
                  <div className="inline-flex p-3 rounded-2xl bg-white shadow-lg">
                    <RealQrCode value={mobileQrUrl || publicOrigin} size={184} />
                  </div>

                  <div className="space-y-1">
                    {qrStatus === 'received' ? (
                      <p className="text-xs font-bold text-emerald-300 inline-flex items-center gap-1.5">
                        <Check className="w-4 h-4" />
                        ¡Foto recibida desde el móvil! Pulsa «Guardar foto» abajo.
                      </p>
                    ) : (
                      <p className="text-xs text-slate-300">
                        {qrStatus === 'creating'
                          ? 'Preparando canal seguro con el móvil...'
                          : 'Esperando foto desde el móvil... Al disparar en el teléfono aparecerá aquí al instante.'}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => void handleCopyMobileLink()}
                      className="min-h-[34px] px-3 rounded-lg bg-white/8 hover:bg-white/15 text-[11px] font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedLink ? 'Enlace copiado' : 'Copiar enlace móvil'}</span>
                    </button>
                  </div>
                </>
              )}
            </div>
          )}

          {captureTab === 'camera' && (
            <div className="rounded-2xl bg-[#06080D] border border-white/12 p-4 space-y-3">
              <div className="relative aspect-square max-w-[260px] mx-auto rounded-2xl overflow-hidden bg-black border border-white/15">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                {!cameraActive && (
                  <div className="absolute inset-0 flex items-center justify-center p-4 text-center text-xs text-slate-400">
                    Iniciando cámara...
                  </div>
                )}
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  disabled={!cameraActive}
                  onClick={handleSnapWebcam}
                  className="min-h-[40px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Camera className="w-4 h-4" />
                  <span>Hacer foto ahora</span>
                </button>
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'user' ? 'environment' : 'user'))}
                  className="min-h-[40px] px-3 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Girar cámara</span>
                </button>
              </div>
            </div>
          )}

          {captureTab === 'file' && (
            <div className="rounded-2xl bg-[#06080D] border border-dashed border-amber-400/40 p-6 text-center space-y-3">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handleFileChange(e)}
                className="hidden"
              />
              <p className="text-xs text-slate-300">
                Haz una foto con la cámara nativa del dispositivo o elige una imagen de la galería.
              </p>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] text-xs font-black inline-flex items-center gap-2 cursor-pointer"
              >
                <Upload className="w-4 h-4" />
                <span>{busy ? 'Procesando foto...' : 'Abrir cámara o galería'}</span>
              </button>
            </div>
          )}

          {/* Live Square Portrait Preview */}
          {previewDataUrl && (
            <div className="rounded-2xl bg-emerald-950/25 border border-emerald-500/40 p-3.5 flex items-center gap-3.5">
              <img
                src={previewDataUrl}
                alt="Vista previa foto socio"
                className="w-16 h-16 rounded-xl object-cover object-top border border-emerald-400/60 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-emerald-300">Vista previa lista</p>
                <p className="text-[11px] text-slate-300">
                  Esta foto aparecerá junto al nombre en Recepción, Gestión, App Coach y todos los
                  chats.
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-5 py-3.5 border-t border-white/10 flex items-center justify-between gap-2 bg-[#090D14]">
          <button
            type="button"
            onClick={onClose}
            className="min-h-[40px] px-4 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={!previewDataUrl}
            onClick={() => {
              if (!previewDataUrl) return;
              onConfirmPhoto(previewDataUrl);
              onClose();
            }}
            className="min-h-[40px] px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-45 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Check className="w-4 h-4" />
            <span>Guardar foto del socio</span>
          </button>
        </div>
      </div>
    </div>
  );
};
