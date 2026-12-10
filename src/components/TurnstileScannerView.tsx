import React, { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import type { User } from 'firebase/auth';
import {
  ArrowLeft,
  Camera,
  CheckCircle2,
  Clock,
  Coffee,
  ImagePlus,
  KeyRound,
  LogIn,
  LogOut,
  PlayCircle,
  RefreshCw,
  ScanLine,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Usb,
  Volume2,
  VolumeX,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { useHardwareQrScanner } from '../hooks/useHardwareQrScanner';
import { normalizeHardwareQrScan } from '../utils/qrScannerHid';
import {
  awardLoyaltyPointsByQrScan,
  verifyAndLogTurnstileScan,
  type LiveAccessLog,
  type LiveGymMember,
  type PurchasePointsQrOutcome,
  type TurnstileScanOutcome,
} from '../services/liveGymService';
import type {
  AccountingTransaction,
  GuestPass,
  PurchasePointCategory,
  StaffEmployee,
} from '../types/gym';
import {
  buildStaffQrPayload,
  calculatePurchasePoints,
  formatMinutesAsHours,
  parseStaffQrPayload,
} from '../utils/direccionLogic';
import { resolveEffectiveFeeStatus } from '../utils/gymLogic';
import type { AccessGateMode } from '../utils/gymOccupancyAnalytics';
import { BOOTSTRAPPED_OWNER_EMAIL, OFFICIAL_GYM_EMAIL } from '../firebase';

export interface StaffQrClockResult {
  action: 'entrada' | 'salida';
  employeeId: string;
  employeeName: string;
  timeLabel: string;
  workedMinutes?: number;
}

interface TurnstileScannerViewProps {
  authUser: User | null;
  isLiveAdmin: boolean;
  isSigningIn?: boolean;
  authError?: string | null;
  authNotice?: { tone: 'success' | 'warning' | 'info'; message: string } | null;
  onDismissAuthError?: () => void;
  onDismissAuthNotice?: () => void;
  onSignInGoogle: (loginHintEmail?: string) => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  onRefreshLiveMembers?: () => Promise<unknown>;
  isRefreshingMembers?: boolean;
  liveMembers: LiveGymMember[];
  localFallbackMembers: LiveGymMember[];
  liveAccessLogs: LiveAccessLog[];
  accountingTransactions?: AccountingTransaction[];
  localGuestPasses?: GuestPass[];
  onLocalGuestPassConsumed?: (passId: string, usedAtIso: string) => void;
  staffEmployees?: StaffEmployee[];
  onLocalScanRecorded?: (outcome: TurnstileScanOutcome) => void;
  onStaffQrClock?: (
    employeeId: string,
    employeeName: string
  ) => Promise<StaffQrClockResult | null> | StaffQrClockResult | null;
  onPurchasePointsAwarded?: (outcome: PurchasePointsQrOutcome) => void;
  onOpenScannerVideoTutorial?: () => void;
  onExitScanner: () => void;
}

type ScannerMode = 'acceso' | 'puntos';

const POINT_CATEGORIES: PurchasePointCategory[] = [
  'Fit Café',
  'Suplementación',
  'Merchandising',
];

const QUICK_POINTS_PRESETS = [25, 50, 100, 200];

function playTurnstileTone(
  kind: 'granted' | 'denied' | 'unknown' | 'points',
  enabled: boolean
): void {
  if (!enabled || typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    if (kind === 'granted') {
      [880, 1320].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now + idx * 0.12);
        gain.gain.setValueAtTime(0.001, now + idx * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.28, now + idx * 0.12 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.12 + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.12);
        osc.stop(now + idx * 0.12 + 0.24);
      });
    } else if (kind === 'points') {
      [660, 990, 1320].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now + idx * 0.09);
        gain.gain.setValueAtTime(0.001, now + idx * 0.09);
        gain.gain.exponentialRampToValueAtTime(0.24, now + idx * 0.09 + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.18);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + idx * 0.09);
        osc.stop(now + idx * 0.09 + 0.2);
      });
    } else if (kind === 'denied') {
      [0, 0.2, 0.4].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(230, now + offset);
        gain.gain.setValueAtTime(0.001, now + offset);
        gain.gain.exponentialRampToValueAtTime(0.24, now + offset + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.15);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + offset);
        osc.stop(now + offset + 0.16);
      });
    } else {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(420, now);
      gain.gain.setValueAtTime(0.18, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.26);
    }

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Ignore audio context autoplay restrictions until user taps
  }
}

export const TurnstileScannerView: React.FC<TurnstileScannerViewProps> = ({
  authUser,
  isLiveAdmin,
  isSigningIn = false,
  authError = null,
  authNotice = null,
  onDismissAuthError,
  onDismissAuthNotice,
  onSignInGoogle,
  onSignOutGoogle,
  onRefreshLiveMembers,
  isRefreshingMembers = false,
  liveMembers,
  localFallbackMembers,
  liveAccessLogs,
  accountingTransactions,
  localGuestPasses,
  onLocalGuestPassConsumed,
  staffEmployees = [],
  onLocalScanRecorded,
  onStaffQrClock,
  onPurchasePointsAwarded,
  onOpenScannerVideoTutorial,
  onExitScanner,
}) => {
  const [scannerMode, setScannerMode] = useState<ScannerMode>('acceso');
  const [gateMode, setGateMode] = useState<AccessGateMode>(() => {
    if (typeof window === 'undefined') return 'auto';
    const door = new URLSearchParams(window.location.search).get('door')?.toLowerCase();
    if (door === 'entrada' || door === 'salida') return door;
    return 'auto';
  });
  const [purchaseCategory, setPurchaseCategory] = useState<PurchasePointCategory>('Fit Café');
  const [purchaseEuros, setPurchaseEuros] = useState<string>('5');
  const [manualPointsOverride, setManualPointsOverride] = useState<number | null>(50);

  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [photoScanStatus, setPhotoScanStatus] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [hardwareScannerEnabled, setHardwareScannerEnabled] = useState(true);
  const [manualCode, setManualCode] = useState('');
  const [isValidating, setIsValidating] = useState(false);

  const [lastOutcome, setLastOutcome] = useState<TurnstileScanOutcome | null>(null);
  const [lastPointsOutcome, setLastPointsOutcome] = useState<PurchasePointsQrOutcome | null>(null);
  const [lastStaffClock, setLastStaffClock] = useState<StaffQrClockResult | null>(null);
  const [localScans, setLocalScans] = useState<TurnstileScanOutcome[]>([]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const photoInputRef = useRef<HTMLInputElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastScannedRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const outcomeTimerRef = useRef<number | null>(null);

  const computedPointsToAward =
    manualPointsOverride !== null
      ? manualPointsOverride
      : calculatePurchasePoints(Number.parseFloat(purchaseEuros.replace(',', '.')) || 0, purchaseCategory);

  const stopCamera = useCallback(() => {
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const scheduleClearBanner = useCallback((ms: number) => {
    if (outcomeTimerRef.current !== null) {
      window.clearTimeout(outcomeTimerRef.current);
    }
    outcomeTimerRef.current = window.setTimeout(() => {
      setLastOutcome(null);
      setLastPointsOutcome(null);
      setLastStaffClock(null);
    }, ms);
  }, []);

  const processQrString = useCallback(
    async (rawQr: string, sourceLabel?: string) => {
      const trimmed = rawQr.trim();
      if (!trimmed || isValidating) return;

      const nowMs = Date.now();
      if (lastScannedRef.current.code === trimmed && nowMs - lastScannedRef.current.at < 2600) {
        return;
      }
      lastScannedRef.current = { code: trimmed, at: nowMs };
      setIsValidating(true);

      try {
        // MODE 2: PUNTOS POR COMPRA (TIENDA / FIT CAFÉ / MERCHANDISING)
        if (scannerMode === 'puntos') {
          const ptsOutcome = await awardLoyaltyPointsByQrScan({
            rawQr: trimmed,
            pointsToAdd: Math.max(5, computedPointsToAward || 50),
            category: purchaseCategory,
            scannerUser: authUser,
            isLiveAdmin,
            localFallbackMembers: liveMembers.length > 0 ? liveMembers : localFallbackMembers,
          });
          setLastOutcome(null);
          setLastStaffClock(null);
          setLastPointsOutcome(ptsOutcome);
          if (ptsOutcome.ok) {
            onPurchasePointsAwarded?.(ptsOutcome);
          }
          playTurnstileTone(ptsOutcome.ok ? 'points' : 'unknown', soundEnabled);
          scheduleClearBanner(6500);
          return;
        }

        // MODE 1A: EMPLOYEE QR CLOCK-IN / CLOCK-OUT (FD:STAFF:...)
        const parsedStaff = parseStaffQrPayload(trimmed);
        if (parsedStaff && onStaffQrClock) {
          const clockResult = await onStaffQrClock(parsedStaff.employeeId, parsedStaff.employeeName);
          if (clockResult) {
            setLastOutcome(null);
            setLastPointsOutcome(null);
            setLastStaffClock(clockResult);
            playTurnstileTone('granted', soundEnabled);
            scheduleClearBanner(6000);
            return;
          }
        }

        // MODE 1B: MEMBER OR SINGLE-USE COURTESY PASS TURNSTILE ACCESS
        const gateTag =
          gateMode === 'entrada'
            ? 'Puerta Entrada'
            : gateMode === 'salida'
              ? 'Puerta Salida'
              : 'Auto E/S';
        const outcome = await verifyAndLogTurnstileScan({
          rawQr: trimmed,
          scannerLabel:
            sourceLabel
              ? `${sourceLabel} · ${gateTag}`
              : facingMode === 'user'
                ? `Móvil Torno Frontal · ${gateTag}`
                : `Móvil Torno Trasera · ${gateTag}`,
          scannerUser: authUser,
          isLiveAdmin,
          localFallbackMembers: liveMembers.length > 0 ? liveMembers : localFallbackMembers,
          accountingTransactions,
          localGuestPasses,
          onLocalGuestPassConsumed,
          gateMode,
          recentAccessLogs: liveAccessLogs,
        });

        setLastPointsOutcome(null);
        setLastStaffClock(null);
        setLastOutcome(outcome);
        setLocalScans((prev) => [outcome, ...prev].slice(0, 8));
        onLocalScanRecorded?.(outcome);

        playTurnstileTone(
          outcome.allowed
            ? 'granted'
            : outcome.status === 'blocked_fee_overdue' || outcome.status === 'blocked_admission'
              ? 'denied'
              : 'unknown',
          soundEnabled
        );

        scheduleClearBanner(outcome.status === 'scanner_not_connected' ? 9000 : 5500);
      } catch (err) {
        const now = new Date();
        const scannedAtLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
          now.getMinutes()
        ).padStart(2, '0')}:${String(now.getSeconds()).padStart(2, '0')}`;
        setLastPointsOutcome(null);
        setLastStaffClock(null);
        setLastOutcome({
          found: false,
          allowed: false,
          status: 'unknown_qr',
          title: 'ERROR AL VALIDAR QR',
          message:
            err instanceof Error
              ? err.message
              : 'No se pudo comprobar el QR ahora mismo. Revisa la conexión e inténtalo de nuevo.',
          memberName: 'Error de red',
          memberCode: trimmed.slice(0, 24),
          scannedAtLabel,
        });
      } finally {
        setIsValidating(false);
      }
    },
    [
      accountingTransactions,
      authUser,
      computedPointsToAward,
      facingMode,
      gateMode,
      isLiveAdmin,
      isValidating,
      liveAccessLogs,
      liveMembers,
      localFallbackMembers,
      onLocalScanRecorded,
      onPurchasePointsAwarded,
      onStaffQrClock,
      purchaseCategory,
      scannerMode,
      scheduleClearBanner,
      soundEnabled,
    ]
  );

  const handlePhotoFileSelected = useCallback(
    async (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      e.target.value = '';
      if (!file) return;

      setPhotoScanStatus('Leyendo código QR de la foto...');
      try {
        const imageUrl = URL.createObjectURL(file);
        const img = new Image();
        await new Promise<void>((resolve, reject) => {
          img.onload = () => resolve();
          img.onerror = () => reject(new Error('No se pudo cargar la imagen.'));
          img.src = imageUrl;
        });

        let decodedData: string | null = null;
        const maxSizes = [1200, 800, 520];
        const tempCanvas = document.createElement('canvas');
        const ctx = tempCanvas.getContext('2d', { willReadFrequently: true });

        if (ctx) {
          for (const maxDim of maxSizes) {
            const scale = Math.min(1, maxDim / Math.max(img.naturalWidth, img.naturalHeight));
            const w = Math.max(1, Math.round(img.naturalWidth * scale));
            const h = Math.max(1, Math.round(img.naturalHeight * scale));
            tempCanvas.width = w;
            tempCanvas.height = h;
            ctx.drawImage(img, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'attemptBoth',
            });
            if (decoded?.data) {
              decodedData = decoded.data;
              break;
            }
          }
        }
        URL.revokeObjectURL(imageUrl);

        if (!decodedData) {
          setPhotoScanStatus(
            'No se detectó ningún QR nítido en la foto. Acércate un poco más al recuadro blanco del pase QR e inténtalo de nuevo.'
          );
          return;
        }
        setPhotoScanStatus(null);
        await processQrString(decodedData, 'Móvil Lector (Foto QR)');
      } catch {
        setPhotoScanStatus('No se pudo procesar la foto del QR. Inténtalo de nuevo.');
      }
    },
    [processQrString]
  );

  const startCamera = useCallback(
    async (targetFacing: 'environment' | 'user') => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        setCameraError(
          'Este navegador no permite acceso directo a la cámara. Usa la validación manual por código abajo.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 720 },
            height: { ideal: 720 },
          },
          audio: false,
        });
        streamRef.current = stream;
        setCameraActive(true);

        window.setTimeout(() => {
          if (videoRef.current) {
            videoRef.current.srcObject = stream;
            void videoRef.current.play().catch(() => {});
          }
        }, 60);
      } catch {
        setCameraError(
          'Permite el acceso a la cámara en tu móvil (HTTPS) o prueba ahora mismo usando el código manual de abajo.'
        );
      }
    },
    [stopCamera]
  );

  useEffect(() => {
    if (!cameraActive) return;

    let lastTick = 0;
    const scanLoop = (timestamp: number) => {
      if (timestamp - lastTick >= 85) {
        lastTick = timestamp;
        const video = videoRef.current;
        const canvas = canvasRef.current;
        if (video && canvas && video.readyState === video.HAVE_ENOUGH_DATA && video.videoWidth > 0) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            const w = Math.min(640, video.videoWidth);
            const h = Math.round((video.videoHeight / video.videoWidth) * w);
            canvas.width = w;
            canvas.height = h;
            ctx.drawImage(video, 0, 0, w, h);
            const imageData = ctx.getImageData(0, 0, w, h);
            const decoded = jsQR(imageData.data, imageData.width, imageData.height, {
              inversionAttempts: 'attemptBoth',
            });
            if (decoded?.data) {
              void processQrString(decoded.data);
            }
          }
        }
      }
      rafRef.current = window.requestAnimationFrame(scanLoop);
    };

    rafRef.current = window.requestAnimationFrame(scanLoop);
    return () => {
      if (rafRef.current !== null) {
        window.cancelAnimationFrame(rafRef.current);
        rafRef.current = null;
      }
    };
  }, [cameraActive, processQrString]);

  useEffect(() => {
    return () => {
      stopCamera();
      if (outcomeTimerRef.current !== null) {
        window.clearTimeout(outcomeTimerRef.current);
      }
    };
  }, [stopCamera]);

  const { lastHardwareScan, hardwareScanCount } = useHardwareQrScanner({
    enabled: hardwareScannerEnabled,
    onScan: (normalized) => {
      void processQrString(normalized, 'Lector Tera HW0001 (USB / 2.4GHz / BT)');
    },
  });

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeHardwareQrScan(manualCode);
    if (!normalized) return;
    void processQrString(normalized, 'Lector Físico / Manual');
    setManualCode('');
  };

  const quickTestMembers = (liveMembers.length > 0 ? liveMembers : localFallbackMembers).slice(0, 4);

  const outerRingClass =
    lastPointsOutcome !== null
      ? lastPointsOutcome.ok
        ? 'border-amber-400 shadow-[0_0_50px_rgba(251,191,36,0.28)]'
        : 'border-amber-500/60'
      : lastStaffClock !== null
        ? 'border-[#33C1FF] shadow-[0_0_50px_rgba(0,168,255,0.28)]'
        : lastOutcome === null
          ? scannerMode === 'puntos'
            ? 'border-amber-400/45'
            : 'border-white/10'
          : lastOutcome.allowed
            ? 'border-emerald-400 shadow-[0_0_50px_rgba(16,185,129,0.28)]'
            : lastOutcome.status === 'blocked_fee_overdue' ||
                lastOutcome.status === 'blocked_admission'
              ? 'border-red-500 shadow-[0_0_50px_rgba(239,68,68,0.35)]'
              : 'border-amber-400';

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F1F5F9] flex flex-col">
      {/* Top Kiosk Bar */}
      <header className="sticky top-0 z-30 h-16 bg-[#06080D]/95 backdrop-blur-md border-b border-white/10 px-4 sm:px-6 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onExitScanner();
            }}
            aria-label="Salir del Lector QR"
            className="min-h-[40px] px-2.5 sm:px-3 rounded-xl bg-[#0D121B] hover:bg-white/10 border border-white/12 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Volver a Dirección</span>
          </button>
          <div className="sm:hidden shrink-0">
            <BrandLogo variant="mark" size={34} />
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <BrandLogo variant="navbar" size={32} />
            <span
              className={`hidden md:inline text-xs font-semibold ${
                scannerMode === 'puntos' ? 'text-amber-300' : 'text-[#33C1FF]'
              }`}
            >
              · {scannerMode === 'puntos' ? 'Modo Puntos Tienda / Bar' : 'Modo Acceso y Fichajes'}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span
            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1.5 border whitespace-nowrap ${
              isLiveAdmin
                ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-200'
            }`}
          >
            {isLiveAdmin ? (
              <Wifi className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <WifiOff className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="sm:hidden">
              {isLiveAdmin ? `En vivo (${liveMembers.length})` : 'Local'}
            </span>
            <span className="hidden sm:inline">
              {isLiveAdmin
                ? `Sincronizado · ${liveMembers.length} socios`
                : 'Modo prueba local'}
            </span>
          </span>

          {isLiveAdmin && onRefreshLiveMembers && (
            <button
              type="button"
              disabled={isRefreshingMembers}
              onClick={() => void onRefreshLiveMembers()}
              aria-label="Actualizar socios de la nube"
              className="min-h-[40px] px-2.5 rounded-xl bg-[#0D121B] border border-white/12 flex items-center gap-1.5 text-[11px] font-semibold text-slate-200 hover:border-[#00A8FF] disabled:opacity-50 cursor-pointer"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-[#33C1FF] ${isRefreshingMembers ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Recargar</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setSoundEnabled((prev) => !prev)}
            aria-label={soundEnabled ? 'Silenciar sonido del lector' : 'Activar sonido del lector'}
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0D121B] border border-white/12 flex items-center justify-center text-slate-200 hover:border-[#00A8FF] cursor-pointer"
          >
            {soundEnabled ? (
              <Volume2 className="w-4 h-4 text-[#33C1FF]" />
            ) : (
              <VolumeX className="w-4 h-4 text-slate-500" />
            )}
          </button>
        </div>
      </header>

      {authError && (
        <div
          role="alert"
          className="bg-red-950/95 border-b border-red-500/50 px-4 py-3 text-xs text-red-100 flex items-center justify-between gap-3"
        >
          <span className="max-w-4xl mx-auto">{authError}</span>
          {onDismissAuthError && (
            <button
              type="button"
              onClick={onDismissAuthError}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          )}
        </div>
      )}

      {authNotice && (
        <div
          role="status"
          className="bg-[#0D1A2B] border-b border-[#00A8FF]/40 px-4 py-2.5 text-xs text-sky-100 flex items-center justify-between gap-3"
        >
          <span className="max-w-4xl mx-auto font-medium">{authNotice.message}</span>
          {onDismissAuthNotice && (
            <button
              type="button"
              onClick={onDismissAuthNotice}
              className="px-2.5 py-1 rounded-md bg-white/10 hover:bg-white/20 text-white font-semibold shrink-0 cursor-pointer"
            >
              Cerrar
            </button>
          )}
        </div>
      )}

      <main className="flex-1 w-full max-w-4xl mx-auto px-4 py-5 space-y-5">
        {/* DUAL MODE SWITCHER: ACCESO TORNO / EMPLEADOS vs PUNTOS POR COMPRA TIENDA/BAR */}
        <div
          role="tablist"
          aria-label="Seleccionar modo del Lector QR"
          className="grid grid-cols-1 sm:grid-cols-2 gap-3"
        >
          <button
            type="button"
            role="tab"
            aria-selected={scannerMode === 'acceso'}
            onClick={() => {
              setScannerMode('acceso');
              setLastPointsOutcome(null);
            }}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 cursor-pointer ${
              scannerMode === 'acceso'
                ? 'bg-emerald-950/35 border-emerald-400 text-white shadow-[0_0_24px_rgba(16,185,129,0.2)]'
                : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                scannerMode === 'acceso'
                  ? 'bg-emerald-400 text-[#04070D]'
                  : 'bg-white/8 text-emerald-300'
              }`}
            >
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black tracking-wide">
                1. Acceso Torno · Alta Nueva · Empleados
              </p>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Prueba QRs de altas nuevas, valida entrada de socios y ficha entrada/salida de
                empleados.
              </p>
            </div>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={scannerMode === 'puntos'}
            onClick={() => {
              setScannerMode('puntos');
              setLastOutcome(null);
              setLastStaffClock(null);
            }}
            className={`p-4 rounded-2xl border-2 text-left transition-all flex items-start gap-3 cursor-pointer ${
              scannerMode === 'puntos'
                ? 'bg-amber-950/35 border-amber-400 text-white shadow-[0_0_24px_rgba(251,191,36,0.2)]'
                : 'bg-[#0D121B] border-white/10 text-slate-300 hover:border-white/25'
            }`}
          >
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                scannerMode === 'puntos'
                  ? 'bg-amber-400 text-[#04070D]'
                  : 'bg-white/8 text-amber-300'
              }`}
            >
              <ShoppingBag className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-black tracking-wide">
                2. Puntos por Compra (Tienda / Fit Café)
              </p>
              <p className="text-xs text-slate-300 mt-0.5 leading-relaxed">
                Escanea el QR del socio al cobrar en bar, suplementación o ropa para sumarle puntos.
              </p>
            </div>
          </button>
        </div>

        {/* Auth Prompt for Live Sync with Reception PC */}
        {!isLiveAdmin ? (
          <div className="rounded-2xl bg-amber-950/45 border-2 border-amber-400/70 p-4 flex flex-col gap-3">
            <div className="space-y-1">
              <p className="text-xs font-bold text-amber-200">
                {authUser
                  ? `Cuenta conectada sin permisos de lector: ${authUser.email ?? 'usuario'}`
                  : 'Conecta este móvil con Recepción para leer socios reales'}
              </p>
              <p className="text-xs text-slate-200 leading-relaxed">
                Inicia sesión con una cuenta autorizada del club para sincronizar altas nuevas,
                fichajes y puntos de tienda en tiempo real:
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void onSignInGoogle(OFFICIAL_GYM_EMAIL)}
                className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-50 text-[#04070D] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0" />
                {isSigningIn ? 'Conectando...' : `Entrar: ${OFFICIAL_GYM_EMAIL}`}
              </button>
              <button
                type="button"
                disabled={isSigningIn}
                onClick={() => void onSignInGoogle(BOOTSTRAPPED_OWNER_EMAIL)}
                className="min-h-[42px] px-4 rounded-xl bg-[#111927] hover:bg-[#19253A] disabled:opacity-50 border border-amber-400/40 text-amber-100 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
              >
                <LogIn className="w-4 h-4 shrink-0 text-amber-300" />
                Entrar: {BOOTSTRAPPED_OWNER_EMAIL}
              </button>
              {authUser && onSignOutGoogle && (
                <button
                  type="button"
                  onClick={() => void onSignOutGoogle()}
                  className="min-h-[42px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Cerrar sesión
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-emerald-200 font-medium">
              Lector conectado en vivo como{' '}
              <strong className="text-white">{authUser?.email}</strong> ·{' '}
              <strong className="text-emerald-300">{liveMembers.length}</strong> socios reales
              cargados
            </span>
            {onSignOutGoogle && (
              <button
                type="button"
                onClick={() => void onSignOutGoogle()}
                className="text-[11px] text-slate-300 hover:text-white underline cursor-pointer"
              >
                Cambiar cuenta
              </button>
            )}
          </div>
        )}

        {/* HARDWARE SCANNER BAR: TERA HW0001 (USB / 2.4GHz / BLUETOOTH PLUG & PLAY) */}
        <div
          className={`rounded-2xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
            hardwareScannerEnabled
              ? 'bg-[#091522] border-[#00A8FF]/45'
              : 'bg-[#0D121B] border-white/10'
          }`}
        >
          <div className="flex items-start gap-3 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                hardwareScannerEnabled
                  ? 'bg-[#00A8FF]/18 text-[#33C1FF]'
                  : 'bg-white/8 text-slate-400'
              }`}
            >
              <Usb className="w-5 h-5" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <p className="text-sm font-bold text-white flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <span>Lector Físico Tera HW0001 (USB · 2.4GHz · Bluetooth)</span>
                <span
                  className={`text-xs font-semibold ${
                    hardwareScannerEnabled ? 'text-emerald-300' : 'text-slate-400'
                  }`}
                >
                  · {hardwareScannerEnabled ? 'Listo en segundo plano' : 'En pausa'}
                </span>
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {lastHardwareScan ? (
                  <>
                    Última lectura pistola a las{' '}
                    <strong className="font-mono tabular-nums text-white">
                      {lastHardwareScan.atLabel}
                    </strong>{' '}
                    · <span className="font-mono text-[#33C1FF]">{lastHardwareScan.normalized}</span>{' '}
                    ({hardwareScanCount} {hardwareScanCount === 1 ? 'lectura' : 'lecturas'})
                  </>
                ) : (
                  'Enchufa el cable USB o el receptor 2.4GHz y pasa el QR del móvil por delante del soporte: detecta y corrige automáticamente el teclado español sin hacer clic en ningún recuadro.'
                )}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div
              className="inline-flex rounded-xl bg-[#060910] border border-white/12 p-0.5"
              role="group"
              aria-label="Modo de puerta Entrada o Salida"
            >
              {(
                [
                  { id: 'auto', label: 'Auto (E/S)' },
                  { id: 'entrada', label: 'Entrada' },
                  { id: 'salida', label: 'Salida' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setGateMode(opt.id)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-xs font-bold cursor-pointer ${
                    gateMode === opt.id
                      ? opt.id === 'salida'
                        ? 'bg-sky-400 text-[#04070D]'
                        : 'bg-emerald-400 text-[#04070D]'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            {onOpenScannerVideoTutorial && (
              <button
                type="button"
                onClick={onOpenScannerVideoTutorial}
                className="min-h-[40px] px-3.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/50 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <PlayCircle className="w-4 h-4 text-amber-300 shrink-0" />
                Vídeo Instalación Tera
              </button>
            )}
            <button
              type="button"
              onClick={() => setHardwareScannerEnabled((prev) => !prev)}
              className={`min-h-[40px] px-3.5 rounded-xl border text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
                hardwareScannerEnabled
                  ? 'bg-[#00A8FF]/18 hover:bg-[#00A8FF]/28 border-[#00A8FF]/55 text-[#33C1FF]'
                  : 'bg-[#131B28] hover:bg-white/10 border-white/15 text-slate-300'
              }`}
            >
              <ScanLine className="w-4 h-4 shrink-0" />
              {hardwareScannerEnabled ? 'Pistola Activa' : 'Activar Pistola'}
            </button>
          </div>
        </div>

        {/* PURCHASE POINTS CONFIGURATOR (Only visible in Mode 2) */}
        {scannerMode === 'puntos' && (
          <div className="rounded-2xl bg-gradient-to-br from-amber-500/12 via-[#0D121B] to-[#0D121B] border-2 border-amber-400/50 p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5" />
                  Configurar puntos a sumar antes de escanear el QR del socio
                </p>
                <p className="text-xs text-slate-300 mt-0.5">
                  Elige el tipo de compra y los euros o un botón rápido; al escanear el QR se
                  acreditan automáticamente en su perfil.
                </p>
              </div>
              <div className="px-3.5 py-2 rounded-xl bg-amber-400/20 border border-amber-400/60 text-right">
                <p className="text-[10px] uppercase tracking-wider text-amber-200 font-bold">
                  Acreditará al escanear
                </p>
                <p className="text-xl font-black font-mono text-amber-300">
                  +{computedPointsToAward} pts
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
              <div className="md:col-span-5 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-300">
                  Categoría de compra
                </span>
                <div className="grid grid-cols-3 gap-1.5">
                  {POINT_CATEGORIES.map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setPurchaseCategory(cat)}
                      className={`min-h-[38px] px-2 rounded-lg text-[11px] font-bold border cursor-pointer transition-colors ${
                        purchaseCategory === cat
                          ? 'bg-amber-400 border-amber-300 text-[#04070D]'
                          : 'bg-[#06080D] border-white/12 text-slate-200 hover:border-amber-400/50'
                      }`}
                    >
                      {cat}
                    </button>
                  ))}
                </div>
              </div>

              <div className="md:col-span-3 space-y-1.5">
                <label
                  htmlFor="purchase-euros-input"
                  className="block text-[11px] font-semibold text-slate-300"
                >
                  Importe compra (€)
                </label>
                <input
                  id="purchase-euros-input"
                  type="number"
                  min={1}
                  step="0.5"
                  value={purchaseEuros}
                  onChange={(e) => {
                    setPurchaseEuros(e.target.value);
                    setManualPointsOverride(null);
                  }}
                  className="w-full min-h-[38px] rounded-lg bg-[#06080D] border border-white/15 px-3 text-xs font-mono text-white focus:outline-none focus:border-amber-400"
                />
              </div>

              <div className="md:col-span-4 space-y-1.5">
                <span className="text-[11px] font-semibold text-slate-300">
                  Atajos directos de puntos
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_POINTS_PRESETS.map((pts) => (
                    <button
                      key={pts}
                      type="button"
                      onClick={() => setManualPointsOverride(pts)}
                      className={`min-h-[38px] px-2.5 rounded-lg text-xs font-mono font-bold border cursor-pointer ${
                        manualPointsOverride === pts
                          ? 'bg-amber-400 border-amber-300 text-[#04070D]'
                          : 'bg-[#06080D] border-white/12 text-amber-200 hover:border-amber-400/50'
                      }`}
                    >
                      +{pts}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Main Scanner Kiosk Frame */}
        <div
          className={`rounded-3xl bg-[#0D121B] border-2 p-4 sm:p-6 space-y-5 transition-all ${outerRingClass}`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p
                className={`text-xs font-semibold ${
                  scannerMode === 'puntos' ? 'text-amber-300' : 'text-[#33C1FF]'
                }`}
              >
                {scannerMode === 'puntos'
                  ? `FitnessDreams Benidorm · Puntos QR (${purchaseCategory})`
                  : 'FitnessDreams Benidorm · Acceso Torno, Altas y Fichajes'}
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold text-white tracking-[0.01em]">
                {scannerMode === 'puntos'
                  ? 'Escanear QR para Dar Puntos'
                  : 'Lector QR de Acceso y Fichaje'}
              </h1>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={photoInputRef}
                type="file"
                accept="image/*"
                capture="environment"
                onChange={(e) => void handlePhotoFileSelected(e)}
                className="hidden"
              />
              <button
                type="button"
                disabled={isValidating}
                onClick={() => photoInputRef.current?.click()}
                className="min-h-[42px] px-3.5 rounded-xl bg-[#131B28] hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
              >
                <ImagePlus className="w-4 h-4 text-[#33C1FF]" />
                Hacer foto al QR
              </button>
              {cameraActive ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const next = facingMode === 'environment' ? 'user' : 'environment';
                      setFacingMode(next);
                      void startCamera(next);
                    }}
                    className="min-h-[42px] px-3.5 rounded-xl bg-[#131B28] hover:bg-white/10 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4 text-[#33C1FF]" />
                    {facingMode === 'environment' ? 'Usar frontal' : 'Usar trasera'}
                  </button>
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Pausar cámara
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => void startCamera(facingMode)}
                  className={`min-h-[44px] px-4 rounded-xl text-[#04070D] text-xs font-bold flex items-center gap-2 cursor-pointer ${
                    scannerMode === 'puntos'
                      ? 'bg-amber-400 hover:bg-amber-300'
                      : 'bg-[#00A8FF] hover:bg-[#33C1FF]'
                  }`}
                >
                  <Camera className="w-4 h-4" />
                  Activar Cámara Lector QR
                </button>
              )}
            </div>
          </div>

          {photoScanStatus && (
            <div
              role="status"
              className="rounded-xl bg-[#0B1524] border border-[#00A8FF]/40 px-4 py-2.5 text-xs text-sky-100"
            >
              {photoScanStatus}
            </div>
          )}

          {/* GOLD RESULT BANNER: PURCHASE POINTS CREDITED */}
          {lastPointsOutcome && (
            <div
              role="status"
              aria-live="assertive"
              data-testid="turnstile-points-result"
              className={`rounded-2xl p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                lastPointsOutcome.ok
                  ? 'bg-amber-950/70 border-amber-400 text-amber-50'
                  : 'bg-red-950/75 border-red-400 text-red-50'
              }`}
            >
              <div className="flex items-start gap-3.5">
                {lastPointsOutcome.ok ? (
                  <Coffee className="w-10 h-10 text-amber-300 shrink-0" />
                ) : (
                  <ShieldAlert className="w-10 h-10 text-red-400 shrink-0" />
                )}
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-black tracking-wide leading-tight">
                    {lastPointsOutcome.ok
                      ? `+${lastPointsOutcome.pointsAdded} PUNTOS AÑADIDOS · ${lastPointsOutcome.category.toUpperCase()}`
                      : 'NO SE PUDIERON SUMAR PUNTOS'}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {lastPointsOutcome.memberName}{' '}
                    <span className="font-mono text-xs opacity-80">
                      · {lastPointsOutcome.memberCode}
                    </span>
                  </p>
                  <p className="text-xs opacity-95 leading-relaxed">{lastPointsOutcome.message}</p>
                </div>
              </div>
              <div className="text-right font-mono text-xs shrink-0">
                <p>{lastPointsOutcome.scannedAtLabel}</p>
                {lastPointsOutcome.ok && (
                  <p className="text-amber-300 font-black text-base mt-0.5">
                    Saldo: {lastPointsOutcome.newBalance} pts
                  </p>
                )}
              </div>
            </div>
          )}

          {/* BLUE RESULT BANNER: EMPLOYEE QR CLOCK-IN / CLOCK-OUT */}
          {lastStaffClock && (
            <div
              role="status"
              aria-live="assertive"
              data-testid="turnstile-staff-result"
              className="rounded-2xl p-5 border-2 bg-[#0A1E33] border-[#33C1FF] text-sky-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
            >
              <div className="flex items-start gap-3.5">
                <Clock className="w-10 h-10 text-[#33C1FF] shrink-0" />
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-black tracking-wide leading-tight">
                    FICHAJE EMPLEADO ·{' '}
                    {lastStaffClock.action === 'entrada'
                      ? 'ENTRADA REGISTRADA'
                      : 'SALIDA REGISTRADA'}
                  </p>
                  <p className="text-sm font-semibold text-white">{lastStaffClock.employeeName}</p>
                  <p className="text-xs text-sky-200 leading-relaxed">
                    {lastStaffClock.action === 'entrada'
                      ? 'Inicio de jornada guardado en el registro horario mensual obligatorio.'
                      : `Fin de jornada guardado.${
                          typeof lastStaffClock.workedMinutes === 'number'
                            ? ` Tiempo trabajado hoy: ${formatMinutesAsHours(
                                lastStaffClock.workedMinutes
                              )}.`
                            : ''
                        }`}
                  </p>
                </div>
              </div>
              <div className="text-right font-mono text-sm font-bold text-[#33C1FF] shrink-0">
                {lastStaffClock.timeLabel}
              </div>
            </div>
          )}

          {/* GREEN/RED RESULT BANNER: MEMBER ACCESS */}
          {lastOutcome && (
            <div
              role="status"
              aria-live="assertive"
              data-testid="turnstile-scan-result"
              className={`rounded-2xl p-5 border-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                lastOutcome.allowed
                  ? 'bg-emerald-950/80 border-emerald-400 text-emerald-50'
                  : lastOutcome.status === 'blocked_fee_overdue' ||
                      lastOutcome.status === 'blocked_admission'
                    ? 'bg-red-950/85 border-red-500 text-red-50'
                    : 'bg-amber-950/75 border-amber-400 text-amber-50'
              }`}
            >
              <div className="flex items-start gap-3.5">
                {lastOutcome.allowed ? (
                  <CheckCircle2 className="w-10 h-10 text-emerald-400 shrink-0" />
                ) : (
                  <ShieldAlert
                    className={`w-10 h-10 shrink-0 ${
                      lastOutcome.status === 'blocked_fee_overdue' ||
                      lastOutcome.status === 'blocked_admission'
                        ? 'text-red-400'
                        : 'text-amber-300'
                    }`}
                  />
                )}
                <div className="space-y-1">
                  <p className="text-lg sm:text-xl font-black tracking-wide leading-tight">
                    {lastOutcome.title}
                  </p>
                  <p className="text-sm font-semibold text-white">
                    {lastOutcome.memberName}{' '}
                    <span className="font-mono text-xs opacity-80">· {lastOutcome.memberCode}</span>
                    {lastOutcome.tier ? ` · ${lastOutcome.tier}` : ''}
                  </p>
                  <p className="text-xs opacity-90 leading-relaxed">{lastOutcome.message}</p>
                </div>
              </div>
              <div className="text-right font-mono text-xs shrink-0 opacity-85">
                <p>{lastOutcome.scannedAtLabel}</p>
                {lastOutcome.allowed && typeof lastOutcome.streakDays === 'number' && (
                  <p className="text-emerald-300 font-bold mt-0.5">
                    Racha: {lastOutcome.streakDays} días
                  </p>
                )}
              </div>
            </div>
          )}

          {/* Camera Viewport */}
          <div
            className={`relative rounded-2xl bg-[#06080D] border border-white/10 overflow-hidden w-full flex items-center justify-center ${
              cameraActive ? 'aspect-[4/3] sm:aspect-[16/9] max-h-[380px]' : 'min-h-[250px]'
            }`}
          >
            {cameraActive ? (
              <>
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
                  <div
                    className={`w-56 h-56 sm:w-64 sm:h-64 rounded-2xl border-2 shadow-[0_0_0_9999px_rgba(6,8,13,0.45)] relative ${
                      scannerMode === 'puntos' ? 'border-amber-400' : 'border-[#00A8FF]'
                    }`}
                  >
                    <span
                      className={`absolute -top-1 -left-1 w-6 h-6 border-t-4 border-l-4 rounded-tl-lg ${
                        scannerMode === 'puntos' ? 'border-amber-300' : 'border-[#33C1FF]'
                      }`}
                    />
                    <span
                      className={`absolute -top-1 -right-1 w-6 h-6 border-t-4 border-r-4 rounded-tr-lg ${
                        scannerMode === 'puntos' ? 'border-amber-300' : 'border-[#33C1FF]'
                      }`}
                    />
                    <span
                      className={`absolute -bottom-1 -left-1 w-6 h-6 border-b-4 border-l-4 rounded-bl-lg ${
                        scannerMode === 'puntos' ? 'border-amber-300' : 'border-[#33C1FF]'
                      }`}
                    />
                    <span
                      className={`absolute -bottom-1 -right-1 w-6 h-6 border-b-4 border-r-4 rounded-br-lg ${
                        scannerMode === 'puntos' ? 'border-amber-300' : 'border-[#33C1FF]'
                      }`}
                    />
                  </div>
                </div>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1.5 rounded-lg bg-black/80 text-xs text-white font-medium whitespace-nowrap">
                  {scannerMode === 'puntos'
                    ? `Acerca el QR del socio para sumar +${computedPointsToAward} pts`
                    : 'Acerca el QR del socio o del empleado al recuadro'}
                </div>
              </>
            ) : (
              <div className="text-center p-6 space-y-3 max-w-md">
                <div
                  className={`w-14 h-14 rounded-2xl mx-auto flex items-center justify-center border ${
                    scannerMode === 'puntos'
                      ? 'bg-amber-400/15 border-amber-400/45'
                      : 'bg-[#00A8FF]/15 border-[#00A8FF]/40'
                  }`}
                >
                  {scannerMode === 'puntos' ? (
                    <ShoppingBag className="w-7 h-7 text-amber-300" />
                  ) : (
                    <Camera className="w-7 h-7 text-[#33C1FF]" />
                  )}
                </div>
                <p className="text-base font-bold text-white">
                  {scannerMode === 'puntos'
                    ? `Listo para sumar +${computedPointsToAward} pts (${purchaseCategory})`
                    : 'Cámara lista para probar altas, accesos y fichajes'}
                </p>
                <p className="text-xs text-slate-400 leading-relaxed">
                  {scannerMode === 'puntos'
                    ? 'Activa la cámara trasera y escanea el Pase QR del socio tras pagar en Fit Café, suplementación o tienda.'
                    : 'Usa cámara trasera en mano para probar un alta nueva o cámara frontal en soporte para torno y fichaje de empleados.'}
                </p>
                <div className="flex flex-wrap justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setFacingMode('environment');
                      void startCamera('environment');
                    }}
                    className={`min-h-[42px] px-4 rounded-xl text-[#04070D] text-xs font-bold cursor-pointer ${
                      scannerMode === 'puntos'
                        ? 'bg-amber-400 hover:bg-amber-300'
                        : 'bg-[#00A8FF] hover:bg-[#33C1FF]'
                    }`}
                  >
                    Cámara Trasera (En mano)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setFacingMode('user');
                      void startCamera('user');
                    }}
                    className="min-h-[42px] px-4 rounded-xl bg-[#131B28] hover:bg-white/10 border border-white/15 text-white text-xs font-semibold cursor-pointer"
                  >
                    Cámara Frontal (Soporte)
                  </button>
                </div>
                {cameraError && (
                  <p role="alert" className="text-xs text-amber-300 pt-1">
                    {cameraError}
                  </p>
                )}
              </div>
            )}
            <canvas ref={canvasRef} className="hidden" />
          </div>

          {/* Manual Fallback + Quick Test Validation */}
          <div className="space-y-3 pt-1">
            <form onSubmit={handleManualSubmit} className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <KeyRound className="w-4 h-4 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={manualCode}
                  onChange={(e) => setManualCode(e.target.value)}
                  aria-label="Código manual del socio o empleado"
                  placeholder={
                    scannerMode === 'puntos'
                      ? 'Código de socio para dar puntos (ej. FD-0042)'
                      : 'Código manual socio o empleado (ej. FD-0042 o FD:STAFF:emp-javi|Javi Busta)'
                  }
                  className="w-full min-h-[44px] pl-9 pr-3 rounded-xl bg-[#06080D] border border-white/12 text-xs font-mono text-white placeholder:text-slate-500 focus:outline-none focus:border-amber-400"
                />
              </div>
              <button
                type="submit"
                disabled={isValidating}
                className={`min-h-[44px] px-4 rounded-xl disabled:opacity-50 text-[#04070D] text-xs font-bold cursor-pointer whitespace-nowrap ${
                  scannerMode === 'puntos'
                    ? 'bg-amber-400 hover:bg-amber-300'
                    : 'bg-[#00A8FF] hover:bg-[#33C1FF]'
                }`}
              >
                {scannerMode === 'puntos' ? `Dar +${computedPointsToAward} pts` : 'Validar código'}
              </button>
            </form>

            {/* Quick 1-Tap Test Buttons */}
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] text-slate-400 mr-1">
                {scannerMode === 'puntos' ? 'Probar suma de puntos:' : 'Probar socio:'}
              </span>
              {quickTestMembers.map((m) => {
                const effectiveStatus = resolveEffectiveFeeStatus(m.feeStatus, m.paidUntilDateIso);
                const isBlocked = Boolean(m.qrBlocked) || effectiveStatus === 'pendiente';
                return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => void processQrString(`FD:MEMBER:${m.id}|${m.memberCode}`)}
                  className={`min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                    scannerMode === 'puntos'
                      ? 'bg-amber-500/15 border-amber-400/45 text-amber-200 hover:bg-amber-500/25'
                      : isBlocked
                        ? 'bg-red-500/15 border-red-500/40 text-red-300 hover:bg-red-500/25'
                        : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/20'
                  }`}
                >
                  {m.name.split(' ')[0]} (
                  {scannerMode === 'puntos'
                    ? `+${computedPointsToAward} pts`
                    : m.qrBlocked
                      ? 'Bloqueo Admisión'
                      : effectiveStatus === 'pendiente'
                        ? 'Bloqueado'
                        : 'Al día'}
                  )
                </button>
                );
              })}

              {scannerMode === 'acceso' && staffEmployees.length > 0 && onStaffQrClock && (
                <>
                  <span className="text-[11px] text-slate-500 mx-1">· Fichar empleado:</span>
                  {staffEmployees.slice(0, 3).map((emp) => (
                    <button
                      key={emp.id}
                      type="button"
                      onClick={() => void processQrString(buildStaffQrPayload(emp.id, emp.name))}
                      className="min-h-[34px] px-2.5 rounded-lg text-[11px] font-semibold border bg-[#00A8FF]/12 border-[#00A8FF]/40 text-[#33C1FF] hover:bg-[#00A8FF]/22 cursor-pointer transition-colors"
                    >
                      QR {emp.name.split(' ')[0]}
                    </button>
                  ))}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Live Scan History Strip */}
        <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#00A8FF]" />
              Últimos pasos por el lector (
              {liveAccessLogs.length > 0 ? liveAccessLogs.length : localScans.length})
            </h2>
            <span className="text-[11px] text-slate-400">
              {isLiveAdmin ? 'Guardado en vivo en el ordenador del gym' : 'Historial local de prueba'}
            </span>
          </div>

          {liveAccessLogs.length > 0 ? (
            <div className="divide-y divide-white/8">
              {liveAccessLogs.slice(0, 6).map((log) => (
                <div key={log.id} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">
                      {log.memberName}{' '}
                      <span className="font-mono text-slate-400">· {log.memberCode}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">{log.scannerLabel}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-bold ${
                        log.allowed ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {log.allowed ? 'PERMITIDO' : 'BLOQUEADO · CUOTA'}
                    </span>
                    <p className="text-[11px] font-mono text-slate-500">{log.createdAtLabel}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : localScans.length > 0 ? (
            <div className="divide-y divide-white/8">
              {localScans.map((scan, idx) => (
                <div
                  key={`${scan.memberCode}-${idx}`}
                  className="py-2.5 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-white truncate">
                      {scan.memberName}{' '}
                      <span className="font-mono text-slate-400">· {scan.memberCode}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">{scan.title}</p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-bold ${
                        scan.allowed ? 'text-emerald-400' : 'text-red-400'
                      }`}
                    >
                      {scan.allowed ? 'PERMITIDO' : 'DENEGADO'}
                    </span>
                    <p className="text-[11px] font-mono text-slate-500">{scan.scannedAtLabel}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-400 py-3">
              Aún no se ha escaneado ningún Pase QR. Activa la cámara o pulsa un botón de prueba
              rápida arriba.
            </p>
          )}
        </div>
      </main>
    </div>
  );
};
