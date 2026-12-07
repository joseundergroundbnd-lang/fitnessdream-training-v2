import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Copy,
  ExternalLink,
  Lock,
  ShieldCheck,
  Upload,
  UserCheck,
  X,
} from 'lucide-react';
import { BULL_AVATAR_URL, CHALLENGE_PEDESTAL_IMG, TELJU_LOGO_URL } from '../data/seedData';
import type { MemberEmailLink, MemberPrivacyConsents, MemberProfile } from '../types/gym';
import {
  buildAndroidChromeIntentUrl,
  detectMobileBrowserAuthContext,
} from '../utils/mobileBrowserAuth';
import {
  createPrivacyConsentsRecord,
  isRealUploadedMemberPhoto,
} from '../utils/privacyCompliance';
import { BrandLogo } from './BrandLogo';
import { PrivacyPolicyModal } from './PrivacyPolicyModal';
import { PWAInstallButton } from './PWAInstallPrompt';

import type { User } from 'firebase/auth';

interface RegistrationViewProps {
  initialProfile: MemberProfile;
  authUser?: User | null;
  isSigningIn?: boolean;
  authNeedsBrowserHelp?: boolean;
  receptionEmailLink?: MemberEmailLink | null;
  checkingReceptionLink?: boolean;
  onSignInGoogle?: () => Promise<void>;
  onSignOutGoogle?: () => Promise<void>;
  onCompleteRegistration: (data: {
    name: string;
    alias: string;
    email: string;
    phone: string;
    memberNumberInput?: string;
    goal: string;
    avatarUrl: string;
    receptionEmailLink?: MemberEmailLink | null;
    privacyConsents: MemberPrivacyConsents;
  }) => void | Promise<void>;
  onQuickDemoEnter: () => void;
}

const GOALS = [
  'Hipertrofia y Fuerza',
  'Perder Grasa y Recomposición',
  'Crear Hábito y Constancia',
  'Jiu-Jitsu, Boxeo y Rendimiento',
];

export const RegistrationView: React.FC<RegistrationViewProps> = ({
  initialProfile,
  authUser,
  isSigningIn = false,
  authNeedsBrowserHelp = false,
  receptionEmailLink = null,
  checkingReceptionLink = false,
  onSignInGoogle,
  onSignOutGoogle,
  onCompleteRegistration,
  onQuickDemoEnter,
}) => {
  const isLockedByReception = Boolean(receptionEmailLink);
  const [name, setName] = useState(initialProfile.isRegistered ? initialProfile.name : '');
  const [alias, setAlias] = useState(initialProfile.isRegistered ? initialProfile.alias : '');
  const [email, setEmail] = useState(initialProfile.isRegistered ? initialProfile.email : '');
  const [phone, setPhone] = useState(initialProfile.isRegistered ? initialProfile.phone : '');
  const [memberNumberInput, setMemberNumberInput] = useState(
    initialProfile.memberNumber ? String(initialProfile.memberNumber) : ''
  );
  const [goal, setGoal] = useState(GOALS[0]);
  const [avatarUrl, setAvatarUrl] = useState<string>(BULL_AVATAR_URL);
  const [formError, setFormError] = useState<string | null>(null);
  const [heroVideoVoice, setHeroVideoVoice] = useState<'Enceladus' | 'Erinome'>('Enceladus');
  const [copiedAppLink, setCopiedAppLink] = useState(false);

  // RGPD / LOPDGDD / LO 1/1982 Granular Consents — ALL UNCHECKED BY DEFAULT (AEPD requirement)
  const [privacyPolicyAccepted, setPrivacyPolicyAccepted] = useState(false);
  const [ageConfirmed14Plus, setAgeConfirmed14Plus] = useState(false);
  const [internalPhotoConsent, setInternalPhotoConsent] = useState(false);
  const [socialMediaImageConsent, setSocialMediaImageConsent] = useState(false);
  const [marketingConsent, setMarketingConsent] = useState(false);
  const [privacyModalOpen, setPrivacyModalOpen] = useState(false);
  const [privacyModalTab, setPrivacyModalTab] = useState<'resumen' | 'completa' | 'imagen' | 'derechos'>('resumen');

  const mobileBrowserCtx = useMemo(() => detectMobileBrowserAuthContext(), []);
  const androidChromeIntentUrl = useMemo(
    () =>
      typeof window !== 'undefined' && mobileBrowserCtx.isAndroid
        ? buildAndroidChromeIntentUrl(window.location.href)
        : null,
    [mobileBrowserCtx.isAndroid]
  );

  const handleCopyAppLink = async () => {
    if (typeof window === 'undefined') return;
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedAppLink(true);
      window.setTimeout(() => setCopiedAppLink(false), 3000);
    } catch {
      setCopiedAppLink(false);
    }
  };

  const showAndroidPrimaryChromeBreakout = Boolean(
    !authUser && mobileBrowserCtx.needsChromeBreakout && androidChromeIntentUrl
  );
  const showIosExternalBrowserHelp = Boolean(
    !authUser &&
      mobileBrowserCtx.isIos &&
      (mobileBrowserCtx.isInAppBrowser || mobileBrowserCtx.isStandalonePwa || authNeedsBrowserHelp)
  );

  // Auto-populate EVERY field from Dirección's Gmail pre-registration!
  useEffect(() => {
    if (!receptionEmailLink) return;
    setName(receptionEmailLink.name || '');
    setAlias(
      receptionEmailLink.alias ||
        receptionEmailLink.name.split(' ')[0] ||
        'Socio'
    );
    setEmail(receptionEmailLink.email || authUser?.email || '');
    setPhone(receptionEmailLink.phone || '');
    setMemberNumberInput(
      receptionEmailLink.memberNumber
        ? String(receptionEmailLink.memberNumber)
        : receptionEmailLink.memberCode || ''
    );
    if (receptionEmailLink.goal && GOALS.includes(receptionEmailLink.goal)) {
      setGoal(receptionEmailLink.goal);
    }
    if (receptionEmailLink.avatarUrl) {
      setAvatarUrl(receptionEmailLink.avatarUrl);
    }
  }, [receptionEmailLink, authUser?.email]);

  useEffect(() => {
    if (!authUser || receptionEmailLink) return;
    if (!name && authUser.displayName) setName(authUser.displayName);
    if (!email && authUser.email) setEmail(authUser.email);
  }, [authUser, name, email, receptionEmailLink]);

  // Live phone/webcam selfie capture state
  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const handleStartCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      // Fallback directly to native mobile camera file picker
      fileInputRef.current?.click();
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false,
      });
      streamRef.current = stream;
      setCameraActive(true);
      window.setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
        }
      }, 60);
    } catch {
      setCameraError('No pudimos abrir la cámara directa. Puedes hacer o subir tu foto desde el botón.');
      fileInputRef.current?.click();
    }
  };

  const handleCaptureFrame = () => {
    if (!videoRef.current) return;
    const canvas = document.createElement('canvas');
    const size = 360;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const vw = videoRef.current.videoWidth || size;
    const vh = videoRef.current.videoHeight || size;
    const minDim = Math.min(vw, vh);
    const sx = (vw - minDim) / 2;
    const sy = (vh - minDim) / 2;
    ctx.drawImage(videoRef.current, sx, sy, minDim, minDim, 0, 0, size, size);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    setAvatarUrl(dataUrl);
    stopCamera();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const raw = reader.result;
        const img = new Image();
        img.onload = () => {
          const size = 320;
          const canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            setAvatarUrl(raw);
            return;
          }
          const minSide = Math.min(img.width, img.height);
          const sx = (img.width - minSide) / 2;
          const sy = (img.height - minSide) / 2;
          ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
          setAvatarUrl(canvas.toDataURL('image/jpeg', 0.8));
        };
        img.onerror = () => setAvatarUrl(raw);
        img.src = raw;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setFormError('Introduce tu nombre y apellidos para crear tu perfil de socio.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Introduce un correo electrónico válido para guardar tus progresos.');
      return;
    }
    if (!privacyPolicyAccepted) {
      setFormError(
        'Para cumplir con el RGPD/LOPDGDD debes leer y aceptar la Política de Privacidad antes de crear tu ficha.'
      );
      return;
    }
    if (!ageConfirmed14Plus) {
      setFormError(
        'Debes confirmar que tienes al menos 14 años o cuentas con autorización de tu padre/madre/tutor legal (Art. 7 LOPDGDD).'
      );
      return;
    }
    const usingRealPhoto = isRealUploadedMemberPhoto(avatarUrl);
    if (usingRealPhoto && !internalPhotoConsent) {
      setFormError(
        'Has añadido una fotografía real: marca la casilla de autorización de foto interna o pulsa «Usar Toro Avatar» si prefieres no subir foto.'
      );
      return;
    }

    const privacyConsents = createPrivacyConsentsRecord({
      privacyPolicyAccepted: true,
      ageConfirmed14Plus: true,
      internalPhotoConsent: usingRealPhoto ? internalPhotoConsent : internalPhotoConsent,
      socialMediaImageConsent,
      marketingConsent,
      source: 'app-socio',
    });

    setFormError(null);
    stopCamera();
    onCompleteRegistration({
      name: (receptionEmailLink?.name || name).trim(),
      alias:
        (receptionEmailLink?.alias || alias).trim() ||
        (receptionEmailLink?.name || name).trim().split(' ')[0] ||
        'Socio',
      email: (receptionEmailLink?.email || email).trim(),
      phone: (receptionEmailLink?.phone || phone).trim() || '600 000 000',
      memberNumberInput:
        (receptionEmailLink?.memberNumber
          ? String(receptionEmailLink.memberNumber)
          : receptionEmailLink?.memberCode || memberNumberInput
        ).trim() || undefined,
      goal: receptionEmailLink?.goal || goal,
      avatarUrl: usingRealPhoto && internalPhotoConsent ? avatarUrl : BULL_AVATAR_URL,
      receptionEmailLink,
      privacyConsents,
    });
  };

  return (
    <div className="min-h-screen bg-[#06080D] text-[#F1F5F9] flex flex-col justify-center px-4 py-8 sm:px-6 lg:px-10">
      <div className="w-full max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
        {/* Left Brand Showcase Column: Original Logo + Challenge Pedestal + Bull Avatar */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-6 sm:p-8 flex flex-col justify-between gap-6 overflow-hidden">
          <div className="space-y-5">
            <div className="flex items-center justify-between gap-4">
              <BrandLogo variant="lockup" className="h-20 sm:h-24 w-auto -ml-2" />
              <img
                src={TELJU_LOGO_URL}
                alt="Telju Fitness — Equipamiento Oficial"
                referrerPolicy="no-referrer"
                className="h-14 w-auto rounded-lg object-contain border border-white/10"
              />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-medium text-[#33C1FF]">
                  FitnessDreams Benidorm · Acceso de Socios
                </p>
                <PWAInstallButton compact appId="socio" />
              </div>
              <h1 className="text-3xl sm:text-5xl font-bold tracking-[0.01em] text-white leading-[1.06] text-balance">
                Regístrate y guarda cada progreso de tu sueño
              </h1>
              <p className="text-sm text-slate-300 leading-relaxed">
                Tu perfil unifica tu pase QR de torno, tus rutinas enviadas por el Coach Javi, tu
                Aro de Constancia diario y tu foto oficial en los rankings de Mancuerna 70 kg,
                Press Banca y Sentadilla.
              </p>
            </div>

            {/* Inline Explanatory Video: How FitnessDreams App Works */}
            <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/45 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold text-[#33C1FF]">
                    Vídeo explicativo · Cómo funciona la App
                  </p>
                  <p className="text-[11px] text-slate-400">
                    Míralo en 60 segundos con audio antes de empezar a entrenar.
                  </p>
                </div>
                <div
                  className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-[#0D121B] border border-white/10"
                  role="group"
                  aria-label="Cambiar voz del vídeo explicativo"
                >
                  {(['Enceladus', 'Erinome'] as const).map((voice) => (
                    <button
                      key={voice}
                      type="button"
                      onClick={() => setHeroVideoVoice(voice)}
                      aria-pressed={heroVideoVoice === voice}
                      className={`min-h-[30px] px-2.5 rounded-md text-[11px] font-semibold cursor-pointer transition-colors ${
                        heroVideoVoice === voice
                          ? 'bg-[#00A8FF] text-[#04070D]'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {voice}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl overflow-hidden border border-white/10 bg-black flex items-center justify-center">
                <video
                  key={heroVideoVoice}
                  controls
                  playsInline
                  preload="metadata"
                  poster={CHALLENGE_PEDESTAL_IMG}
                  src={
                    heroVideoVoice === 'Erinome'
                      ? '/dossier/Video-Demo-Movil-FitnessDreams-Erinome.webm'
                      : '/dossier/Video-Demo-Movil-FitnessDreams.webm'
                  }
                  className="w-full max-h-[260px] object-contain bg-black"
                />
              </div>
            </div>
          </div>

          {/* Real Pedestal & Toro Avatar showcase */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#06080D]">
              <img
                src={CHALLENGE_PEDESTAL_IMG}
                alt="Pedestal de la Mancuerna del Desafío FitnessDreams"
                referrerPolicy="no-referrer"
                className="w-full h-36 object-cover"
              />
              <div className="p-3">
                <p className="text-xs font-semibold text-white">La Mancuerna del Desafío</p>
                <p className="text-[11px] text-slate-400">Voluntad · Constancia · 70 kg</p>
              </div>
            </div>

            <div className="rounded-xl overflow-hidden border border-white/10 bg-[#06080D]">
              <img
                src={BULL_AVATAR_URL}
                alt="Avatar oficial Toro FitnessDreams — Fusión FitnessDreams y Telju"
                referrerPolicy="no-referrer"
                className="w-full h-36 object-contain bg-black p-1"
              />
              <div className="p-3">
                <p className="text-xs font-semibold text-white">Avatar Oficial Toro Dream</p>
                <p className="text-[11px] text-slate-400">Fusión FitnessDreams × Telju</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Registration Form with Live Camera Photo Capture */}
        <div className="lg:col-span-6 rounded-2xl bg-[#0D121B] border border-white/10 p-6 sm:p-8 flex flex-col justify-between">
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="text-2xl font-bold text-white tracking-[0.01em]">
                  Crear perfil de socio
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Hazte una foto desde tu teléfono para tu pase QR y los rankings del club.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={onQuickDemoEnter}
                  className="min-h-[38px] px-3 rounded-lg bg-white/6 hover:bg-white/12 text-xs font-medium text-slate-300 hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Entrar demo
                </button>
              </div>
            </div>

            {/* Real Multi-Device Google Login Bar */}
            {onSignInGoogle && (
              <div
                className={`rounded-xl p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border ${
                  authUser
                    ? 'bg-emerald-950/35 border-emerald-500/45'
                    : 'bg-amber-950/25 border-amber-500/45'
                }`}
              >
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-bold text-white flex items-center gap-1.5">
                    <span
                      className={`w-2 h-2 rounded-full shrink-0 ${
                        authUser ? 'bg-emerald-400' : 'bg-amber-400'
                      }`}
                    />
                    <span className="truncate">
                      {authUser
                        ? `Conectado con Google: ${authUser.email}`
                        : 'Paso 1 (para aparecer en Coach Javi): entra con Google'}
                    </span>
                  </p>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {authUser
                      ? checkingReceptionLink
                        ? 'Buscando tu ficha oficial en Recepción con tu Gmail...'
                        : isLockedByReception
                          ? '¡Ficha encontrada en Recepción! Tus datos oficiales se han rellenado solos. Solo añade tu foto y pulsa para entrar.'
                          : 'Al pulsar «Registrarme» se guardará en la nube. Si te dieron de alta en Recepción con otro Gmail, cambia de cuenta Google.'
                      : 'Si ya te dieron de alta en Recepción, entra con el mismo Gmail que diste en mostrador: tus datos se rellenarán solos y solo tendrás que añadir tu foto.'}
                  </p>
                </div>
                {authUser ? (
                  onSignOutGoogle && (
                    <button
                      type="button"
                      onClick={() => {
                        void onSignOutGoogle().then(() => {
                          setName('');
                          setAlias('');
                          setEmail('');
                          setPhone('');
                          setMemberNumberInput('');
                        });
                      }}
                      className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold whitespace-nowrap cursor-pointer shrink-0"
                    >
                      Cambiar cuenta Google
                    </button>
                  )
                ) : showAndroidPrimaryChromeBreakout && androidChromeIntentUrl ? (
                  <a
                    href={androidChromeIntentUrl}
                    className="min-h-[40px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black whitespace-nowrap inline-flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Abrir en Google Chrome
                  </a>
                ) : (
                  <button
                    type="button"
                    disabled={isSigningIn}
                    onClick={() => {
                      void onSignInGoogle();
                    }}
                    className="min-h-[40px] px-3.5 rounded-lg bg-white hover:bg-slate-100 disabled:opacity-60 text-[#04070D] text-xs font-bold whitespace-nowrap cursor-pointer shrink-0"
                  >
                    {isSigningIn ? 'Abriendo Google...' : 'Entrar con Google (Gmail)'}
                  </button>
                )}
              </div>
            )}

            {/* Mobile browser / PWA / Samsung Internet / WhatsApp Chrome Custom Tab recovery helper */}
            {!authUser &&
              (showAndroidPrimaryChromeBreakout ||
                showIosExternalBrowserHelp ||
                authNeedsBrowserHelp ||
                (mobileBrowserCtx.isAndroid && Boolean(androidChromeIntentUrl))) && (
                <div
                  role="status"
                  className={`rounded-xl border p-3.5 space-y-2.5 ${
                    showAndroidPrimaryChromeBreakout || showIosExternalBrowserHelp || authNeedsBrowserHelp
                      ? 'bg-amber-950/40 border-amber-400/55'
                      : 'bg-[#06080D] border-white/12'
                  }`}
                >
                  <p
                    className={`text-xs font-bold ${
                      showAndroidPrimaryChromeBreakout || showIosExternalBrowserHelp || authNeedsBrowserHelp
                        ? 'text-amber-200'
                        : 'text-slate-200'
                    }`}
                  >
                    {mobileBrowserCtx.browserWarningLabel
                      ? `Abierto desde ${mobileBrowserCtx.browserWarningLabel}: entra desde Google Chrome`
                      : showIosExternalBrowserHelp
                        ? 'En iPhone: abre el enlace en Safari para entrar con Google'
                        : '¿Te sale el error «firebaseapp.com» o estás abriendo desde WhatsApp / VPN?'}
                  </p>
                  <p
                    className={`text-[11px] leading-relaxed ${
                      showAndroidPrimaryChromeBreakout || showIosExternalBrowserHelp || authNeedsBrowserHelp
                        ? 'text-amber-100/90'
                        : 'text-slate-400'
                    }`}
                  >
                    {mobileBrowserCtx.isAndroid
                      ? 'En Android, abrir Google desde Samsung Internet, WhatsApp, un QR o el icono instalado antes del primer acceso abre una ventana restringida que falla por cookies. Pulsa «Abrir en Google Chrome» (y pausa temporalmente VPN/bloqueador si está activo); una vez dentro, tu sesión quedará guardada.'
                      : mobileBrowserCtx.isIos
                        ? 'Para iniciar sesión con Google sin bloqueos en iPhone, abre este enlace directamente en Safari (pulsa compartir/brújula → «Abrir en Safari» o copia el enlace).'
                        : 'Permite las ventanas emergentes (pop-ups) para esta web o ábrela directamente en Google Chrome / Safari.'}
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {androidChromeIntentUrl && (
                      <a
                        href={androidChromeIntentUrl}
                        className="min-h-[38px] px-3.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-black inline-flex items-center gap-1.5"
                      >
                        <ExternalLink className="w-3.5 h-3.5" />
                        Abrir en Google Chrome
                      </a>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleCopyAppLink()}
                      className="min-h-[38px] px-3 rounded-lg bg-white/10 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      {copiedAppLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-400" />
                          ¡Enlace copiado!
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          Copiar enlace
                        </>
                      )}
                    </button>
                    {showAndroidPrimaryChromeBreakout && onSignInGoogle && (
                      <button
                        type="button"
                        disabled={isSigningIn}
                        onClick={() => {
                          void onSignInGoogle();
                        }}
                        className="min-h-[38px] px-3 rounded-lg bg-white/6 hover:bg-white/14 disabled:opacity-60 text-slate-200 text-xs font-medium cursor-pointer"
                      >
                        {isSigningIn ? 'Abriendo...' : 'Probar acceso Google aquí'}
                      </button>
                    )}
                  </div>
                </div>
              )}

            {isLockedByReception && receptionEmailLink && (
              <div
                role="status"
                className="rounded-xl bg-emerald-950/50 border-2 border-emerald-400/60 p-4 space-y-1.5"
              >
                <p className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" />
                  Ficha oficial cargada desde Recepción · {receptionEmailLink.memberCode}
                </p>
                <p className="text-xs text-emerald-100 leading-relaxed">
                  Hola <strong className="text-white">{receptionEmailLink.name}</strong>. Tus datos
                  personales, número de socio y estado de cuota ya coinciden exactamente con
                  Dirección. <strong className="text-white">Lo único que puedes añadir ahora es tu foto de perfil</strong>.
                </p>
              </div>
            )}

            {/* Selfie / Photo Capture Block */}
            <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center gap-4">
                <div className="w-20 h-20 rounded-full overflow-hidden border-2 border-[#00A8FF] shrink-0 bg-[#0D121B]">
                  <img
                    src={avatarUrl}
                    alt="Foto de perfil del socio"
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>

                <div className="flex-1 space-y-2">
                  <p className="text-xs font-semibold text-white">
                    Tu foto para el Perfil y Rankings
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={handleStartCamera}
                      className="min-h-[40px] px-3.5 rounded-lg bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      Hacer foto con cámara
                    </button>

                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 rounded-lg bg-[#131B28] hover:bg-white/10 text-slate-200 border border-white/10 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-[#00A8FF]" />
                      Subir de galería
                    </button>

                    <button
                      type="button"
                      onClick={() => setAvatarUrl(BULL_AVATAR_URL)}
                      className="min-h-[40px] px-3.5 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 text-xs transition-colors cursor-pointer"
                    >
                      Usar Toro Avatar
                    </button>
                  </div>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={handleFileChange}
                    aria-label="Seleccionar foto de perfil desde la galería del teléfono"
                    className="hidden"
                  />
                </div>
              </div>

              {cameraError && <p className="text-xs text-amber-300">{cameraError}</p>}

              {cameraActive && (
                <div className="space-y-3 pt-2 border-t border-white/8">
                  <div className="relative rounded-xl overflow-hidden bg-black aspect-square max-w-[240px] mx-auto border border-[#00A8FF]/50">
                    <video
                      ref={videoRef}
                      autoPlay
                      playsInline
                      muted
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleCaptureFrame}
                      className="min-h-[40px] px-4 rounded-lg bg-[#00A8FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                    >
                      <Check className="w-4 h-4" />
                      Capturar foto
                    </button>
                    <button
                      type="button"
                      onClick={stopCamera}
                      className="min-h-[40px] px-3 rounded-lg bg-white/8 text-slate-300 text-xs flex items-center gap-1 cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                      Cancelar
                    </button>
                  </div>
                </div>
              )}
            </div>

            {formError && (
              <p role="alert" className="text-xs text-rose-400 font-medium">
                {formError}
              </p>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="reg-name" className="block text-xs text-slate-400 mb-1.5 flex items-center justify-between gap-2">
                  <span>Nombre y apellidos</span>
                  {isLockedByReception && (
                    <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Dirección
                    </span>
                  )}
                </label>
                <input
                  id="reg-name"
                  type="text"
                  placeholder="Ej. Laura García"
                  value={name}
                  readOnly={isLockedByReception}
                  disabled={isLockedByReception}
                  onChange={(e) => setName(e.target.value)}
                  className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm text-white placeholder:text-slate-600 focus:outline-none ${
                    isLockedByReception
                      ? 'border-emerald-500/35 text-emerald-100 opacity-85 cursor-not-allowed'
                      : 'border-white/12 focus:border-[#00A8FF]'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="reg-alias" className="block text-xs text-[#33C1FF] font-semibold mb-1.5 flex items-center justify-between gap-2">
                  <span>Alias público (Rankings y Gym Bro)</span>
                  {isLockedByReception && (
                    <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Dirección
                    </span>
                  )}
                </label>
                <input
                  id="reg-alias"
                  type="text"
                  maxLength={24}
                  placeholder="Ej. LauraFit"
                  value={alias}
                  readOnly={isLockedByReception}
                  disabled={isLockedByReception}
                  onChange={(e) => setAlias(e.target.value)}
                  className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm font-semibold text-white placeholder:text-slate-600 focus:outline-none ${
                    isLockedByReception
                      ? 'border-emerald-500/35 text-emerald-100 opacity-85 cursor-not-allowed'
                      : 'border-[#00A8FF]/45 focus:border-[#00A8FF]'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="reg-email" className="block text-xs text-slate-400 mb-1.5 flex items-center justify-between gap-2">
                  <span>Correo electrónico (Gmail)</span>
                  {isLockedByReception && (
                    <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Vinculado
                    </span>
                  )}
                </label>
                <input
                  id="reg-email"
                  type="email"
                  placeholder="tu@gmail.com"
                  value={email}
                  readOnly={isLockedByReception}
                  disabled={isLockedByReception}
                  onChange={(e) => setEmail(e.target.value)}
                  className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm text-white placeholder:text-slate-600 focus:outline-none ${
                    isLockedByReception
                      ? 'border-emerald-500/35 text-emerald-100 opacity-85 cursor-not-allowed'
                      : 'border-white/12 focus:border-[#00A8FF]'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="reg-phone" className="block text-xs text-slate-400 mb-1.5 flex items-center justify-between gap-2">
                  <span>Teléfono móvil</span>
                  {isLockedByReception && (
                    <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Dirección
                    </span>
                  )}
                </label>
                <input
                  id="reg-phone"
                  type="tel"
                  placeholder="600 123 456"
                  value={phone}
                  readOnly={isLockedByReception}
                  disabled={isLockedByReception}
                  onChange={(e) => setPhone(e.target.value)}
                  className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm font-mono text-white placeholder:text-slate-600 focus:outline-none ${
                    isLockedByReception
                      ? 'border-emerald-500/35 text-emerald-100 opacity-85 cursor-not-allowed'
                      : 'border-white/12 focus:border-[#00A8FF]'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="reg-member-num" className="block text-xs text-amber-300 font-semibold mb-1.5 flex items-center justify-between gap-2">
                  <span>Nº de Socio oficial</span>
                  {isLockedByReception && (
                    <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Dirección
                    </span>
                  )}
                </label>
                <input
                  id="reg-member-num"
                  type="text"
                  placeholder="Ej. 1 (se rellena solo con Gmail)"
                  value={
                    isLockedByReception && receptionEmailLink
                      ? receptionEmailLink.memberCode
                      : memberNumberInput
                  }
                  readOnly={isLockedByReception}
                  disabled={isLockedByReception}
                  onChange={(e) => setMemberNumberInput(e.target.value)}
                  className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm font-mono text-amber-200 placeholder:text-slate-600 focus:outline-none ${
                    isLockedByReception
                      ? 'border-emerald-500/35 opacity-85 cursor-not-allowed'
                      : 'border-amber-400/40 focus:border-amber-400'
                  }`}
                />
              </div>

              <div>
                <label htmlFor="reg-goal" className="block text-xs text-slate-400 mb-1.5 flex items-center justify-between gap-2">
                  <span>Objetivo principal</span>
                  {isLockedByReception && (
                    <span className="text-[10px] font-bold text-emerald-300 inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Dirección
                    </span>
                  )}
                </label>
                <select
                  id="reg-goal"
                  value={goal}
                  disabled={isLockedByReception}
                  onChange={(e) => setGoal(e.target.value)}
                  className={`w-full min-h-[44px] rounded-xl bg-[#06080D] border px-3.5 text-sm text-white focus:outline-none ${
                    isLockedByReception
                      ? 'border-emerald-500/35 opacity-85 cursor-not-allowed'
                      : 'border-white/12 focus:border-[#00A8FF]'
                  }`}
                >
                  {GOALS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="rounded-xl bg-[#06080D] border border-white/10 px-4 py-3 text-xs text-slate-300">
              {isLockedByReception ? (
                <>
                  Tu ficha está vinculada con <strong className="text-emerald-300">Dirección</strong>{' '}
                  por Gmail. Si necesitas corregir algún dato personal, pídelo en Recepción; aquí solo
                  necesitas confirmar tu foto.
                </>
              ) : (
                <>
                  Tu tipo de membresía, cuota y día de pago se asignan en{' '}
                  <strong className="text-[#33C1FF]">Recepción / MEMBRESIAS y TPV</strong> y
                  aparecerán automáticamente en tu perfil.
                </>
              )}
            </div>

            {/* RGPD / LOPDGDD / LO 1/1982 Granular Consent Block (All unchecked by default) */}
            <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/35 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold text-white flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#33C1FF] shrink-0" />
                  <span>Protección de Datos e Imagen (RGPD / LOPDGDD)</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setPrivacyModalTab('resumen');
                    setPrivacyModalOpen(true);
                  }}
                  className="text-[11px] font-bold text-[#33C1FF] hover:underline cursor-pointer"
                >
                  Leer Política de Privacidad
                </button>
              </div>

              <div className="space-y-2.5 text-xs text-slate-300">
                {/* Mandatory 1: Privacy Policy */}
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={privacyPolicyAccepted}
                    onChange={(e) => setPrivacyPolicyAccepted(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#00A8FF] shrink-0 cursor-pointer"
                  />
                  <span className="leading-snug">
                    <strong className="text-white">[Obligatorio]</strong> He leído y acepto la{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setPrivacyModalTab('resumen');
                        setPrivacyModalOpen(true);
                      }}
                      className="text-[#33C1FF] font-semibold underline cursor-pointer"
                    >
                      Política de Privacidad
                    </button>{' '}
                    para gestionar mi alta, acceso QR (no biométrico), clases y rutinas.
                  </span>
                </label>

                {/* Mandatory 2: Age >= 14 */}
                <label className="flex items-start gap-2.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ageConfirmed14Plus}
                    onChange={(e) => setAgeConfirmed14Plus(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded accent-[#00A8FF] shrink-0 cursor-pointer"
                  />
                  <span className="leading-snug">
                    <strong className="text-white">[Obligatorio]</strong> Confirmo que soy mayor de{' '}
                    <strong className="text-white">14 años</strong> (o cuento con autorización firmada
                    de padre/madre/tutor legal en recepción, Art. 7 LOPDGDD).
                  </span>
                </label>

                <div className="pt-2 border-t border-white/10 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-400">
                    Consentimientos voluntarios y revocables en cualquier momento (opcionales):
                  </p>

                  {/* Optional 3: Real photo internal identification */}
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={internalPhotoConsent}
                      onChange={(e) => setInternalPhotoConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
                    />
                    <span className="leading-snug text-slate-300">
                      <strong className="text-amber-300">[Opcional]</strong> Autorizo guardar mi{' '}
                      <strong className="text-white">foto real de perfil</strong> para identificación
                      interna en recepción/torno (si no la marcas, puedes usar el Avatar Toro sin problema).
                    </span>
                  </label>

                  {/* Optional 4: Social Media / Reels Image Consent (LO 1/1982) */}
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={socialMediaImageConsent}
                      onChange={(e) => setSocialMediaImageConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
                    />
                    <span className="leading-snug text-slate-300">
                      <strong className="text-amber-300">[Opcional · LO 1/1982]</strong> Autorizo que
                      mi imagen pueda aparecer en{' '}
                      <strong className="text-white">fotos o vídeos de Redes Sociales / Web</strong>{' '}
                      del club.{' '}
                      <button
                        type="button"
                        onClick={() => {
                          setPrivacyModalTab('imagen');
                          setPrivacyModalOpen(true);
                        }}
                        className="text-[#33C1FF] underline cursor-pointer"
                      >
                        Más info
                      </button>
                      .
                    </span>
                  </label>

                  {/* Optional 5: Commercial promotions */}
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={marketingConsent}
                      onChange={(e) => setMarketingConsent(e.target.checked)}
                      className="mt-0.5 w-4 h-4 rounded accent-amber-400 shrink-0 cursor-pointer"
                    />
                    <span className="leading-snug text-slate-300">
                      <strong className="text-amber-300">[Opcional]</strong> Autorizo recibir avisos de
                      promociones y eventos especiales del club.
                    </span>
                  </label>
                </div>
              </div>
            </div>

            <button
              type="submit"
              className="w-full min-h-[48px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <UserCheck className="w-4 h-4" />
              {isLockedByReception
                ? 'Confirmar privacidad, foto y entrar'
                : 'Aceptar, registrarme y entrar'}
              <ArrowRight className="w-4 h-4" />
            </button>

            <p className="text-[11px] text-slate-500 flex flex-wrap items-center justify-center gap-1.5 text-center">
              <ShieldCheck className="w-3.5 h-3.5 text-[#00A8FF]" />
              <span>Tus datos están aislados por usuario (RGPD/LOPDGDD).</span>
              <button
                type="button"
                onClick={() => {
                  setPrivacyModalTab('derechos');
                  setPrivacyModalOpen(true);
                }}
                className="text-[#33C1FF] hover:underline cursor-pointer"
              >
                Derechos ARCO-POL
              </button>
            </p>
          </form>
        </div>
      </div>

      <PrivacyPolicyModal
        isOpen={privacyModalOpen}
        onClose={() => setPrivacyModalOpen(false)}
        initialTab={privacyModalTab}
      />
    </div>
  );
};
