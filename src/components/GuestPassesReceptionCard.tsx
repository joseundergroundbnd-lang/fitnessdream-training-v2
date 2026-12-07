import React, { useState } from 'react';
import {
  CheckCircle2,
  Gift,
  Mail,
  Printer,
  QrCode,
  Send,
  Ticket,
  UserCheck,
} from 'lucide-react';
import QRCode from 'qrcode';
import type { GuestPass } from '../types/gym';
import { sendGuestCourtesyPassEmail } from '../services/gmailAccountingService';
import {
  REFERRAL_CONVERSION_POINTS,
  buildGuestPassQrPayload,
  buildPrintableGuestPassHtml,
  normalizeGuestPassStatus,
} from '../utils/guestPassLogic';
import { printHtmlDocument } from '../utils/invoiceTemplate';
import { RealQrCode } from './RealQrCode';

interface GuestPassesReceptionCardProps {
  guestPasses: GuestPass[];
  loginHintEmail?: string;
  onMarkGuestPassEmailSent: (passId: string) => Promise<void> | void;
  onConsumeGuestPassOnce: (passId: string) => Promise<void> | void;
  onConvertGuestPassToMember: (
    pass: GuestPass
  ) => Promise<{ awardedPoints: number } | void> | void;
}

export const GuestPassesReceptionCard: React.FC<GuestPassesReceptionCardProps> = ({
  guestPasses,
  loginHintEmail,
  onMarkGuestPassEmailSent,
  onConsumeGuestPassOnce,
  onConvertGuestPassToMember,
}) => {
  const [busyPassId, setBusyPassId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    message: string;
  } | null>(null);

  const pendingEmailCount = guestPasses.filter(
    (p) => normalizeGuestPassStatus(p.status) === 'activo' && !p.emailSent
  ).length;
  const activeCount = guestPasses.filter(
    (p) => normalizeGuestPassStatus(p.status) === 'activo'
  ).length;
  const convertedCount = guestPasses.filter(
    (p) => normalizeGuestPassStatus(p.status) === 'convertido'
  ).length;

  const handleSendEmail = async (pass: GuestPass) => {
    if (!pass.guestEmail) {
      setFeedback({
        tone: 'error',
        message: `El pase ${pass.code} no tiene correo electrónico de invitado registrado.`,
      });
      return;
    }
    setBusyPassId(pass.id);
    setFeedback(null);
    try {
      await sendGuestCourtesyPassEmail({
        guestName: pass.guestName,
        guestEmail: pass.guestEmail,
        inviterName: pass.inviterName || 'Socio FitnessDreams',
        passCode: pass.code,
        qrPayload: pass.qrPayload || buildGuestPassQrPayload(pass.code),
        loginHintEmail,
      });
      await onMarkGuestPassEmailSent(pass.id);
      setFeedback({
        tone: 'success',
        message: `QR de 1 solo uso (${pass.code}) enviado por Gmail a ${pass.guestEmail}.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'No se pudo enviar el pase QR por Gmail. Comprueba los permisos de envío.',
      });
    } finally {
      setBusyPassId(null);
    }
  };

  const handlePrintPass = async (pass: GuestPass) => {
    const qrPayload = pass.qrPayload || buildGuestPassQrPayload(pass.code);
    const qrDataUrl = await QRCode.toDataURL(qrPayload, {
      width: 400,
      margin: 2,
      errorCorrectionLevel: 'M',
    });
    const html = buildPrintableGuestPassHtml({
      guestName: pass.guestName,
      guestEmail: pass.guestEmail || 'Sin email',
      inviterName: pass.inviterName || 'Socio FitnessDreams',
      passCode: pass.code,
      qrDataUrl,
    });
    printHtmlDocument(html);
  };

  const handleConsumeOnce = async (pass: GuestPass) => {
    setBusyPassId(pass.id);
    setFeedback(null);
    try {
      await onConsumeGuestPassOnce(pass.id);
      setFeedback({
        tone: 'success',
        message: `Entrada registrada para ${pass.guestName}. El QR ${pass.code} ha quedado bloqueado (un solo uso).`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message: err instanceof Error ? err.message : 'No se pudo registrar la entrada.',
      });
    } finally {
      setBusyPassId(null);
    }
  };

  const handleConvertAndAward = async (pass: GuestPass) => {
    setBusyPassId(pass.id);
    setFeedback(null);
    try {
      await onConvertGuestPassToMember(pass);
      setFeedback({
        tone: 'success',
        message: `¡Alta de referido registrada! Se han sumado +${REFERRAL_CONVERSION_POINTS} puntos canjeables a ${pass.inviterName || 'el socio que invitó'} y enviado confirmación al chat.`,
      });
    } catch (err) {
      setFeedback({
        tone: 'error',
        message:
          err instanceof Error ? err.message : 'No se pudieron acreditar los puntos de referido.',
      });
    } finally {
      setBusyPassId(null);
    }
  };

  return (
    <section className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF] flex items-center gap-1.5">
            <Ticket className="w-3.5 h-3.5" />
            Pases de Cortesía (1 Día · QR de 1 Solo Uso) y Puntos Referido
          </p>
          <h2 className="text-lg font-bold text-white">
            Invitaciones de Socios y Conversión a Alta (+{REFERRAL_CONVERSION_POINTS} pts)
          </h2>
          <p className="text-xs text-slate-400 leading-relaxed">
            Cuando un socio solicita un pase de cortesía, Recepción responde automáticamente en el chat. Envía aquí el QR de un solo uso al correo del invitado. Si luego se da de alta con ese mismo correo o pulsas <strong className="text-white">Se hizo socio (+{REFERRAL_CONVERSION_POINTS} pts)</strong>, los puntos se acreditan automáticamente al socio que lo trajo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0 text-xs font-mono">
          {pendingEmailCount > 0 && (
            <span className="px-2.5 py-1 rounded-lg bg-amber-400/20 border border-amber-400/45 text-amber-200 font-bold">
              {pendingEmailCount} pendientes de email
            </span>
          )}
          <span className="px-2.5 py-1 rounded-lg bg-emerald-500/15 border border-emerald-500/35 text-emerald-300 font-bold">
            {activeCount} activos
          </span>
          <span className="px-2.5 py-1 rounded-lg bg-[#00A8FF]/15 border border-[#00A8FF]/35 text-[#33C1FF] font-bold">
            {convertedCount} altas referido
          </span>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-start gap-2 ${
            feedback.tone === 'success'
              ? 'bg-emerald-950/50 border border-emerald-500/45 text-emerald-100'
              : 'bg-rose-950/50 border border-rose-500/45 text-rose-200'
          }`}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{feedback.message}</span>
        </div>
      )}

      {guestPasses.length === 0 ? (
        <div className="rounded-xl bg-[#06080D] border border-white/10 p-4 text-xs text-slate-400">
          Todavía no hay solicitudes de Pase de Cortesía registradas. En cuanto un socio invite a un amigo desde su app, aparecerá aquí al instante.
        </div>
      ) : (
        <div className="space-y-3 max-h-[440px] overflow-y-auto pr-1">
          {guestPasses.map((pass) => {
            const st = normalizeGuestPassStatus(pass.status);
            const qrValue = pass.qrPayload || buildGuestPassQrPayload(pass.code);
            const isBusy = busyPassId === pass.id;
            const canConvert = !pass.pointsAwarded && st !== 'convertido' && st !== 'anulado';

            return (
              <div
                key={pass.id}
                className="rounded-xl bg-[#06080D] border border-white/10 p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
              >
                <div className="flex items-start gap-3.5 min-w-0">
                  {st === 'activo' ? (
                    <div className="p-1.5 rounded-xl bg-white border border-[#00A8FF]/50 shrink-0">
                      <RealQrCode value={qrValue} size={64} label={`QR ${pass.code}`} />
                    </div>
                  ) : (
                    <div className="w-[76px] h-[76px] rounded-xl bg-[#0D121B] border border-white/10 flex flex-col items-center justify-center text-slate-500 shrink-0">
                      <QrCode className="w-6 h-6 mb-1" />
                      <span className="text-[10px] font-bold uppercase">
                        {st === 'convertido' ? 'Socio' : 'Usado'}
                      </span>
                    </div>
                  )}

                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-bold text-white">{pass.guestName}</p>
                      <span
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider ${
                          st === 'convertido'
                            ? 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
                            : st === 'usado'
                              ? 'bg-slate-700/70 text-slate-300 border border-white/10'
                              : st === 'anulado'
                                ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                        }`}
                      >
                        {st === 'convertido'
                          ? `Socio (+${pass.pointsAwardedAmount || REFERRAL_CONVERSION_POINTS} pts)`
                          : st === 'usado'
                            ? 'QR consumido (1 uso)'
                            : st === 'anulado'
                              ? 'Anulado'
                              : 'QR Activo · 1 uso'}
                      </span>
                      {pass.emailSent ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-[#00A8FF]/15 text-[#33C1FF] border border-[#00A8FF]/35">
                          Email enviado ✓
                        </span>
                      ) : st === 'activo' ? (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-300 border border-amber-400/35">
                          Pendiente enviar email
                        </span>
                      ) : null}
                    </div>

                    <p className="text-xs text-slate-300 flex items-center gap-1.5 truncate">
                      <Mail className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
                      <span className="truncate">{pass.guestEmail || 'Sin email'}</span>
                    </p>
                    <p className="text-[11px] text-slate-400">
                      Invitado por:{' '}
                      <strong className="text-slate-200">
                        {pass.inviterName || 'Socio'} {pass.inviterCode ? `(${pass.inviterCode})` : ''}
                      </strong>{' '}
                      · Código <span className="font-mono text-[#33C1FF]">{pass.code}</span> ·{' '}
                      {pass.createdAt}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {st === 'activo' && pass.guestEmail && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleSendEmail(pass)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-45 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Send className="w-3.5 h-3.5" />
                      {pass.emailSent ? 'Reenviar QR Email' : 'Enviar QR por Email'}
                    </button>
                  )}

                  {st === 'activo' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleConsumeOnce(pass)}
                      className="min-h-[38px] px-3 rounded-xl bg-[#131B28] hover:bg-emerald-500/20 border border-emerald-500/40 text-emerald-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <UserCheck className="w-3.5 h-3.5" />
                      Registrar entrada (1 uso)
                    </button>
                  )}

                  {canConvert && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleConvertAndAward(pass)}
                      className="min-h-[38px] px-3 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-45 text-[#04070D] text-xs font-black flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                    >
                      <Gift className="w-3.5 h-3.5" />
                      Se hizo socio (+{REFERRAL_CONVERSION_POINTS} pts)
                    </button>
                  )}

                  {st === 'activo' && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handlePrintPass(pass)}
                      title="Imprimir / guardar pase de cortesía"
                      className="min-h-[38px] px-2.5 rounded-xl bg-[#131B28] hover:bg-white/10 border border-white/10 text-slate-300 text-xs font-semibold flex items-center gap-1 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};
