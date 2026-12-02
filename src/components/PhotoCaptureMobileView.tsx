import React, { useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import { Camera, CheckCircle2, RefreshCw, Send, ShieldCheck, Smartphone } from 'lucide-react';
import { compressImageFileToAvatarDataUrl } from '../utils/photoUtils';
import { uploadPhotoToCaptureSession } from '../services/liveGymService';
import { OFFICIAL_GYM_EMAIL } from '../utils/staffAuth';

interface PhotoCaptureMobileViewProps {
  sessionId: string | null;
  memberName: string;
  authUser: User | null;
  isLiveAdmin: boolean;
  isSigningIn: boolean;
  onSignInGoogle: (loginHintEmail?: string) => Promise<void>;
  onGoToDireccion: () => void;
}

export const PhotoCaptureMobileView: React.FC<PhotoCaptureMobileViewProps> = ({
  sessionId,
  memberName,
  authUser,
  isLiveAdmin,
  isSigningIn,
  onSignInGoogle,
  onGoToDireccion,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [sending, setSending] = useState(false);
  const [sentSuccess, setSentSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleFilePicked = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setProcessing(true);
    setErrorMsg(null);
    setSentSuccess(false);
    try {
      const dataUrl = await compressImageFileToAvatarDataUrl(file, 320);
      setPreviewUrl(dataUrl);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'No se pudo procesar la foto.');
    } finally {
      setProcessing(false);
      e.target.value = '';
    }
  };

  const handleSendToReception = async () => {
    if (!sessionId || !previewUrl || !authUser) return;
    setSending(true);
    setErrorMsg(null);
    try {
      await uploadPhotoToCaptureSession({
        sessionId,
        photoDataUrl: previewUrl,
        uploadedByUid: authUser.uid,
      });
      setSentSuccess(true);
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'No se pudo enviar la foto a Recepción. Comprueba que estás conectado con cuenta de Dirección.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#06080D] text-white flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#0D121B] border border-amber-400/40 p-6 space-y-5 shadow-2xl">
        <div className="text-center space-y-1.5">
          <div className="w-12 h-12 rounded-2xl bg-amber-400/15 border border-amber-400/45 text-amber-300 flex items-center justify-center mx-auto">
            <Smartphone className="w-6 h-6" />
          </div>
          <p className="text-[11px] font-black uppercase tracking-widest text-amber-300">
            FitnessDreams · Cámara Móvil QR
          </p>
          <h1 className="text-xl font-bold text-white">Foto de perfil del socio</h1>
          <p className="text-sm font-semibold text-amber-200">{memberName || 'Nuevo Socio'}</p>
        </div>

        {!sessionId ? (
          <div className="rounded-2xl bg-rose-950/40 border border-rose-500/45 p-4 text-center space-y-2">
            <p className="text-sm font-bold text-rose-200">Sesión QR no válida o caducada</p>
            <p className="text-xs text-slate-300">
              Vuelve a pulsar «Hacer foto / QR móvil» en el ordenador de Recepción para generar un
              código nuevo.
            </p>
            <button
              type="button"
              onClick={onGoToDireccion}
              className="min-h-[40px] px-4 rounded-xl bg-amber-400 text-[#04070D] text-xs font-black cursor-pointer"
            >
              Ir a App Dirección
            </button>
          </div>
        ) : !authUser || !isLiveAdmin ? (
          <div className="rounded-2xl bg-[#06080D] border border-amber-400/35 p-4 space-y-3 text-center">
            <ShieldCheck className="w-8 h-8 text-amber-300 mx-auto" />
            <p className="text-sm font-bold text-white">Conecta cuenta Dirección / Staff</p>
            <p className="text-xs text-slate-400">
              Por seguridad, solo el personal autorizado de FitnessDreams puede subir la foto del
              socio a Recepción.
            </p>
            <button
              type="button"
              disabled={isSigningIn}
              onClick={() => void onSignInGoogle(OFFICIAL_GYM_EMAIL)}
              className="w-full min-h-[46px] rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] text-sm font-black cursor-pointer"
            >
              {isSigningIn ? 'Conectando...' : 'Conectar con Google Dirección'}
            </button>
          </div>
        ) : sentSuccess ? (
          <div className="rounded-2xl bg-emerald-950/45 border border-emerald-500/50 p-5 text-center space-y-3">
            <CheckCircle2 className="w-12 h-12 text-emerald-400 mx-auto" />
            <h2 className="text-lg font-bold text-emerald-200">¡Foto enviada a Recepción!</h2>
            {previewUrl && (
              <img
                src={previewUrl}
                alt={memberName}
                className="w-32 h-32 rounded-2xl object-cover object-top mx-auto border-2 border-emerald-400/60"
              />
            )}
            <p className="text-xs text-slate-300">
              La foto ya aparece en la pantalla de Recepción. Puedes cerrar esta pestaña o repetirla
              si quieres otra toma.
            </p>
            <button
              type="button"
              onClick={() => {
                setSentSuccess(false);
                fileInputRef.current?.click();
              }}
              className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              <span>Hacer otra foto</span>
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              onChange={(e) => void handleFilePicked(e)}
              className="hidden"
            />

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/50 border border-rose-500/45 p-3 text-xs text-rose-200"
              >
                {errorMsg}
              </div>
            )}

            {previewUrl ? (
              <div className="space-y-3 text-center">
                <img
                  src={previewUrl}
                  alt={`Vista previa de ${memberName}`}
                  className="w-56 h-56 rounded-2xl object-cover object-top mx-auto border-2 border-amber-400/60 shadow-lg"
                />
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => fileInputRef.current?.click()}
                    className="min-h-[48px] rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-4 h-4" />
                    <span>Repetir</span>
                  </button>
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => void handleSendToReception()}
                    className="min-h-[48px] rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-[#04070D] text-xs font-black inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Send className="w-4 h-4" />
                    <span>{sending ? 'Enviando...' : 'Enviar a Recepción'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                disabled={processing}
                onClick={() => fileInputRef.current?.click()}
                className="w-full min-h-[140px] rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] flex flex-col items-center justify-center gap-2.5 p-5 cursor-pointer transition-colors"
              >
                <Camera className="w-10 h-10" />
                <span className="text-base font-black">
                  {processing ? 'Procesando imagen...' : 'Abrir Cámara del Móvil'}
                </span>
                <span className="text-xs font-semibold opacity-80">
                  Pulsa aquí para hacer la foto al socio
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
