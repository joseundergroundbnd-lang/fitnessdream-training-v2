import type { GuestPass, GuestPassStatus } from '../types/gym';
import { normalizeHardwareQrScan } from './qrScannerHid';

export const GUEST_PASS_QR_PREFIX = 'FD:GUEST:';
export const MAX_MONTHLY_GUEST_PASSES = 2;
export const REFERRAL_CONVERSION_POINTS = 150;

export interface ParsedGuestPassQr {
  valid: boolean;
  passCode: string | null;
  raw: string;
}

export interface GuestPassValidationResult {
  ok: boolean;
  error?: string;
  cleanGuestName?: string;
  cleanGuestEmail?: string;
}

export interface GuestPassScanEvaluation {
  allowed: boolean;
  status: 'granted' | 'denied';
  title: string;
  message: string;
  nextStatus?: GuestPassStatus;
}

export function normalizeGuestPassStatus(
  status: GuestPass['status'] | string | undefined | null
): GuestPassStatus {
  const s = String(status ?? '').trim().toLowerCase();
  if (s === 'usado' || s === 'canjeado') return 'usado';
  if (s === 'convertido') return 'convertido';
  if (s === 'anulado') return 'anulado';
  return 'activo';
}

export function getGuestPassMonthKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}`;
}

export function sanitizeGuestPassCode(input: string): string {
  const cleaned = input
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9\-]/g, '')
    .slice(0, 32);
  return cleaned;
}

export function generateGuestPassCode(randomNum?: number): string {
  const num =
    typeof randomNum === 'number'
      ? Math.max(1000, Math.min(999999, Math.floor(randomNum)))
      : Math.floor(100000 + Math.random() * 899999);
  return `FD-COR-${num}`;
}

export function buildGuestPassQrPayload(passCode: string): string {
  const clean = sanitizeGuestPassCode(passCode) || generateGuestPassCode();
  return `${GUEST_PASS_QR_PREFIX}${clean}`;
}

/**
 * Parses a single-use FitnessDreams Courtesy Pass QR payload:
 * - "FD:GUEST:FD-COR-123456"
 * - or directly "FD-COR-123456"
 * Heals Spanish-keyboard HID corruption from Tera HW0001 USB/Bluetooth scanners.
 */
export function parseGuestPassQrPayload(rawInput: string): ParsedGuestPassQr {
  const raw = normalizeHardwareQrScan(rawInput);
  if (!raw) {
    return { valid: false, passCode: null, raw: '' };
  }

  const upper = raw.toUpperCase();
  if (upper.startsWith(GUEST_PASS_QR_PREFIX)) {
    const body = upper.slice(GUEST_PASS_QR_PREFIX.length);
    const code = sanitizeGuestPassCode(body.split('|')[0] || '');
    if (/^FD-COR-[A-Z0-9]{4,16}$/.test(code)) {
      return { valid: true, passCode: code, raw };
    }
    return { valid: false, passCode: null, raw };
  }

  const direct = sanitizeGuestPassCode(upper);
  if (/^FD-COR-[A-Z0-9]{4,16}$/.test(direct)) {
    return { valid: true, passCode: direct, raw };
  }

  return { valid: false, passCode: null, raw };
}

export function isValidGuestEmail(email: string): boolean {
  const clean = email.trim().toLowerCase();
  return clean.length >= 5 && clean.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean);
}

export function countGuestPassesInMonth(
  passes: GuestPass[],
  monthKey: string = getGuestPassMonthKey()
): number {
  return passes.filter((pass) => {
    const status = normalizeGuestPassStatus(pass.status);
    if (status === 'anulado') return false;
    if (!pass.monthKey) return true;
    return pass.monthKey === monthKey;
  }).length;
}

export function validateGuestPassRequest(params: {
  guestName: string;
  guestEmail: string;
  existingPasses: GuestPass[];
  monthKey?: string;
  maxPerMonth?: number;
}): GuestPassValidationResult {
  const cleanGuestName = params.guestName.trim().replace(/\s+/g, ' ');
  const cleanGuestEmail = params.guestEmail.trim().toLowerCase();
  const monthKey = params.monthKey ?? getGuestPassMonthKey();
  const maxPerMonth = params.maxPerMonth ?? MAX_MONTHLY_GUEST_PASSES;

  if (cleanGuestName.length < 4 || cleanGuestName.split(' ').length < 2) {
    return {
      ok: false,
      error: 'Escribe el nombre completo del invitado (nombre y apellidos) para el control de aforo.',
    };
  }

  if (!isValidGuestEmail(cleanGuestEmail)) {
    return {
      ok: false,
      error: 'Introduce un correo electrónico válido para poder enviar al invitado su pase QR de 1 día.',
    };
  }

  const usedThisMonth = countGuestPassesInMonth(params.existingPasses, monthKey);
  if (usedThisMonth >= maxPerMonth) {
    return {
      ok: false,
      error: `Ya has utilizado tus ${maxPerMonth} pases de cortesía gratuitos de este mes.`,
    };
  }

  const duplicateActive = params.existingPasses.find(
    (p) =>
      (p.guestEmail || '').trim().toLowerCase() === cleanGuestEmail &&
      (!p.monthKey || p.monthKey === monthKey) &&
      normalizeGuestPassStatus(p.status) === 'activo'
  );
  if (duplicateActive) {
    return {
      ok: false,
      error: `Ya existe un pase de cortesía activo para ${cleanGuestEmail} (${duplicateActive.code}).`,
    };
  }

  return {
    ok: true,
    cleanGuestName,
    cleanGuestEmail,
  };
}

/**
 * Strictly enforces 1-time entry for a courtesy guest pass QR.
 */
export function evaluateGuestPassScan(pass: GuestPass): GuestPassScanEvaluation {
  const status = normalizeGuestPassStatus(pass.status);

  if (status === 'activo') {
    return {
      allowed: true,
      status: 'granted',
      title: 'PASE CORTESÍA 1 DÍA · ACCESO PERMITIDO',
      message: `Bienvenido/a ${pass.guestName} (invitado/a por ${pass.inviterName || 'Socio FitnessDreams'}). Este QR de 1 solo uso queda consumido tras esta entrada.`,
      nextStatus: 'usado',
    };
  }

  if (status === 'usado') {
    return {
      allowed: false,
      status: 'denied',
      title: 'QR DE CORTESÍA YA UTILIZADO',
      message: `El pase ${pass.code} de ${pass.guestName} es de un solo uso y ya se consumió en una entrada anterior. Pasa por Recepción si desea darse de alta como socio.`,
    };
  }

  if (status === 'convertido') {
    return {
      allowed: false,
      status: 'denied',
      title: 'PASE YA CONVERTIDO EN ALTA',
      message: `${pass.guestName} ya se dio de alta como socio FitnessDreams. Debe acceder con su propio Pase QR de socio.`,
    };
  }

  return {
    allowed: false,
    status: 'denied',
    title: 'PASE DE CORTESÍA ANULADO',
    message: `El pase ${pass.code} fue anulado por Recepción y no permite acceso.`,
  };
}

function normalizeMatchName(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * Finds the most recent eligible courtesy guest pass matching a newly registered member
 * so Reception can automatically award referral loyalty points to the inviting member.
 */
export function findMatchingReferralGuestPass(
  passes: GuestPass[],
  candidate: { email?: string; name?: string }
): GuestPass | null {
  const targetEmail = (candidate.email || '').trim().toLowerCase();
  const targetName = normalizeMatchName(candidate.name || '');

  const eligible = passes.filter((p) => {
    const st = normalizeGuestPassStatus(p.status);
    return !p.pointsAwarded && st !== 'convertido' && st !== 'anulado';
  });

  if (targetEmail) {
    const byEmail = eligible.find(
      (p) => (p.guestEmail || '').trim().toLowerCase() === targetEmail
    );
    if (byEmail) return byEmail;
  }

  if (targetName.length >= 4) {
    const byName = eligible.find((p) => normalizeMatchName(p.guestName) === targetName);
    if (byName) return byName;
  }

  return null;
}

export function buildReceptionGuestPassAutoReply(params: {
  memberName: string;
  guestName: string;
  guestEmail: string;
  passCode: string;
  referralPoints?: number;
}): string {
  const firstName = params.memberName.trim().split(' ')[0] || 'socio';
  const pts = params.referralPoints ?? REFERRAL_CONVERSION_POINTS;
  return `🙏 ¡Muchas gracias, ${firstName}, por confiar en FitnessDreams Benidorm y traernos a un nuevo posible socio! Hemos recibido tu invitación para ${params.guestName} y generado su Pase QR de Cortesía (${params.passCode}) de un solo uso para 1 día dirigido a ${params.guestEmail}. En cuanto Recepción valide el envío, lo recibirá en su correo para entrar por el torno. 🎁 Además, si finalmente ${params.guestName} se hace socio del club, recibirás +${pts} puntos en tu panel de puntos canjeables por productos Fit Café, suplementación o merchandising.`;
}

export function buildReferralPointsAwardedReply(params: {
  memberName: string;
  guestName: string;
  points?: number;
}): string {
  const firstName = params.memberName.trim().split(' ')[0] || 'socio';
  const pts = params.points ?? REFERRAL_CONVERSION_POINTS;
  return `🎉 ¡Enhorabuena, ${firstName}! Tu invitado/a ${params.guestName} acaba de hacerse socio de FitnessDreams Benidorm. Te hemos sumado automáticamente +${pts} puntos en tu panel de Puntos canjeables por productos del club. ¡Gracias por hacer crecer nuestra familia!`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildPrintableGuestPassHtml(params: {
  guestName: string;
  guestEmail: string;
  inviterName: string;
  passCode: string;
  qrDataUrl: string;
}): string {
  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Pase Cortesía 1 Día · ${escapeHtml(params.guestName)} · FitnessDreams Benidorm</title>
  <style>
    body { margin: 0; padding: 24px; background: #06080d; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; }
    .card { max-width: 480px; margin: 0 auto; background: #0d121b; border: 2px solid #00a8ff; border-radius: 20px; padding: 28px; text-align: center; }
    .eyebrow { color: #33c1ff; font-size: 11px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; margin: 0 0 6px; }
    h1 { margin: 0 0 8px; font-size: 24px; color: #ffffff; }
    .sub { color: #cbd5e1; font-size: 13px; margin: 0 0 20px; line-height: 1.5; }
    .qr-box { display: inline-block; background: #ffffff; padding: 14px; border-radius: 16px; margin-bottom: 14px; }
    .code { font-family: ui-monospace, monospace; font-size: 18px; font-weight: 800; color: #33c1ff; letter-spacing: 0.08em; margin: 0 0 16px; }
    .meta { background: #06080d; border: 1px solid rgba(255,255,255,0.12); border-radius: 12px; padding: 12px 14px; text-align: left; font-size: 12px; color: #cbd5e1; line-height: 1.6; }
    .warn { margin-top: 14px; font-size: 11px; color: #fbbf24; font-weight: 700; }
  </style>
</head>
<body>
  <div class="card">
    <p class="eyebrow">FITNESSDREAMS BENIDORM · INVITACIÓN OFICIAL</p>
    <h1>Pase de Cortesía · 1 Día</h1>
    <p class="sub">Hola <strong>${escapeHtml(params.guestName)}</strong>, ${escapeHtml(params.inviterName)} te ha invitado a entrenar un día gratis en nuestras instalaciones.</p>
    <div class="qr-box">
      <img src="${params.qrDataUrl}" width="210" height="210" alt="Código QR Pase Cortesía ${escapeHtml(params.passCode)}" />
    </div>
    <p class="code">${escapeHtml(params.passCode)}</p>
    <div class="meta">
      <div><strong>Invitado/a:</strong> ${escapeHtml(params.guestName)}</div>
      <div><strong>Email:</strong> ${escapeHtml(params.guestEmail)}</div>
      <div><strong>Invita:</strong> ${escapeHtml(params.inviterName)}</div>
      <div><strong>Validez:</strong> 1 único acceso en torno / recepción</div>
    </div>
    <p class="warn">QR DE UN SOLO USO · Presenta este código en Recepción o en el lector de entrada.</p>
  </div>
</body>
</html>`;
}
