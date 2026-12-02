import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '../firebase';
import type { AccountingTransaction, DailyCashClosure } from '../types/gym';
import type { ClosureExcelArtifact } from '../utils/accountingExcel';
import { formatEur } from '../utils/accountingLogic';

export const GMAIL_SEND_SCOPE = 'https://www.googleapis.com/auth/gmail.send';
const GMAIL_POPUP_TIMEOUT_MS = 45_000;
const GMAIL_SEND_TIMEOUT_MS = 25_000;

// In-memory ONLY OAuth token cache (never persisted to localStorage/sessionStorage)
let cachedGmailAccessToken: string | null = null;
let cachedGmailAccountEmail: string | null = null;

onAuthStateChanged(auth, (user) => {
  if (!user) {
    cachedGmailAccessToken = null;
    cachedGmailAccountEmail = null;
  } else if (
    cachedGmailAccountEmail &&
    user.email &&
    cachedGmailAccountEmail.toLowerCase() !== user.email.toLowerCase()
  ) {
    cachedGmailAccessToken = null;
    cachedGmailAccountEmail = null;
  }
});

export function hasCachedGmailSendToken(): boolean {
  return Boolean(cachedGmailAccessToken);
}

export function clearCachedGmailSendToken(): void {
  cachedGmailAccessToken = null;
  cachedGmailAccountEmail = null;
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number, message: string): Promise<T> {
  let timer: number | undefined;
  return Promise.race([
    promise.finally(() => {
      if (timer !== undefined) window.clearTimeout(timer);
    }),
    new Promise<never>((_, reject) => {
      timer = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    }),
  ]);
}

function mapGmailAuthError(err: unknown): Error {
  const code =
    typeof err === 'object' && err !== null && 'code' in err
      ? String((err as { code?: unknown }).code ?? '')
      : '';
  if (code === 'auth/popup-blocked') {
    return new Error(
      'El navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes para este sitio y pulsa "Enviar Gmail" de nuevo.'
    );
  }
  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return new Error(
      'Se cerró la ventana de permiso de Google antes de autorizar Gmail. Puedes reintentarlo con "Enviar Gmail".'
    );
  }
  if (code === 'auth/unauthorized-domain') {
    return new Error(
      'Este dominio no está autorizado en Firebase Auth para abrir el permiso de Gmail.'
    );
  }
  if (code === 'auth/network-request-failed') {
    return new Error('Sin conexión al conectar con Google Gmail. Revisa tu red e inténtalo de nuevo.');
  }
  if (err instanceof Error && err.message) {
    return err;
  }
  return new Error('No se pudo autorizar el envío por Gmail.');
}

export async function authorizeGmailSendAccess(loginHintEmail?: string): Promise<string> {
  const provider = new GoogleAuthProvider();
  provider.addScope(GMAIL_SEND_SCOPE);
  provider.setCustomParameters({
    prompt: 'consent',
    ...(loginHintEmail ? { login_hint: loginHintEmail.trim().toLowerCase() } : {}),
  });

  try {
    const result = await withTimeout(
      signInWithPopup(auth, provider),
      GMAIL_POPUP_TIMEOUT_MS,
      'La ventana de permiso de Google Gmail tardó demasiado en responder (bloqueada o cerrada en segundo plano). Permite ventanas emergentes e inténtalo de nuevo.'
    );

    const credential = GoogleAuthProvider.credentialFromResult(result);
    const accessToken = credential?.accessToken;
    if (!accessToken) {
      throw new Error(
        'Google no devolvió el permiso de envío de Gmail. Acepta el permiso en la ventana emergente e inténtalo de nuevo.'
      );
    }
    cachedGmailAccessToken = accessToken;
    cachedGmailAccountEmail = result.user?.email ?? null;
    return accessToken;
  } catch (err) {
    throw mapGmailAuthError(err);
  }
}

function encodeBase64Utf8(text: string): string {
  const bytes = new TextEncoder().encode(text);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function toBase64Url(input: string): string {
  return encodeBase64Utf8(input)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function encodeMimeHeaderUtf8(subject: string): string {
  return `=?UTF-8?B?${encodeBase64Utf8(subject)}?=`;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function wrapBase6476(b64: string): string {
  const lines: string[] = [];
  for (let i = 0; i < b64.length; i += 76) {
    lines.push(b64.slice(i, i + 76));
  }
  return lines.join('\r\n');
}

function buildClosureEmailHtml(
  closure: DailyCashClosure,
  dayTransactions: AccountingTransaction[]
): string {
  const activeTx = dayTransactions.filter((t) => t.status === 'cobrada');
  const balanceText =
    Math.abs(closure.varianceEur) < 0.005
      ? 'CAJA CUADRADA (0,00 €)'
      : `${closure.varianceEur > 0 ? '+' : ''}${formatEur(closure.varianceEur)}`;

  const rowsHtml = activeTx
    .slice(0, 80)
    .map(
      (tx) => `
      <tr>
        <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-family:monospace;font-size:12px;">${escapeHtml(tx.timeLabel)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;">${escapeHtml(tx.memberName)}${tx.memberCode ? ` (${escapeHtml(tx.memberCode)})` : ''}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;">${escapeHtml(tx.concept)}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;font-size:12px;">${tx.paymentMethod === 'efectivo' ? 'Metálico' : 'Tarjeta'}</td>
        <td style="padding:6px 8px;border-bottom:1px solid #e5e7eb;text-align:right;font-family:monospace;font-weight:700;font-size:12px;">${escapeHtml(formatEur(tx.finalAmountEur))}</td>
      </tr>`
    )
    .join('');

  return `
  <div style="font-family:Arial,Helvetica,sans-serif;max-width:680px;margin:0 auto;color:#111827;background:#ffffff;border:1px solid #e5e7eb;border-radius:12px;overflow:hidden;">
    <div style="background:#0d121b;color:#ffffff;padding:20px 24px;">
      <div style="font-size:11px;letter-spacing:2px;color:#d4af37;text-transform:uppercase;font-weight:700;">FitnessDreams Benidorm · Contabilidad Dirección</div>
      <h2 style="margin:6px 0 0;font-size:20px;">Cierre Diario de Caja ${escapeHtml(closure.closureNumber)} · ${escapeHtml(closure.dateIso)}</h2>
      <p style="margin:4px 0 0;font-size:12px;color:#9ca3af;">Cerrado a las ${escapeHtml(closure.closedAtLabel)} por ${escapeHtml(closure.closedByName)}</p>
    </div>

    <div style="padding:20px 24px;">
      <table style="width:100%;border-collapse:collapse;margin-bottom:18px;">
        <tr>
          <td style="padding:12px;background:#ecfdf5;border:1px solid #a7f3d0;border-radius:8px;width:33%;">
            <div style="font-size:11px;color:#065f46;text-transform:uppercase;font-weight:700;">Metálico</div>
            <div style="font-size:20px;font-weight:800;color:#064e3b;font-family:monospace;">${escapeHtml(formatEur(closure.cashSalesEur))}</div>
            <div style="font-size:11px;color:#047857;">${closure.cashCount} cobros</div>
          </td>
          <td style="width:8px;"></td>
          <td style="padding:12px;background:#eff6ff;border:1px solid #bfdbfe;border-radius:8px;width:33%;">
            <div style="font-size:11px;color:#1e40af;text-transform:uppercase;font-weight:700;">Tarjeta TPV</div>
            <div style="font-size:20px;font-weight:800;color:#1e3a8a;font-family:monospace;">${escapeHtml(formatEur(closure.cardSalesEur))}</div>
            <div style="font-size:11px;color:#1d4ed8;">${closure.cardCount} cobros</div>
          </td>
          <td style="width:8px;"></td>
          <td style="padding:12px;background:#fefce8;border:1px solid #fde68a;border-radius:8px;width:33%;">
            <div style="font-size:11px;color:#854d0e;text-transform:uppercase;font-weight:700;">Total Ventas (Z)</div>
            <div style="font-size:20px;font-weight:800;color:#713f12;font-family:monospace;">${escapeHtml(formatEur(closure.totalSalesEur))}</div>
            <div style="font-size:11px;color:#a16207;">${closure.cashCount + closure.cardCount} operaciones</div>
          </td>
        </tr>
      </table>

      <table style="width:100%;border-collapse:collapse;background:#f9fafb;border:1px solid #e5e7eb;margin-bottom:18px;">
        <tr>
          <td style="padding:8px 12px;font-size:13px;">Fondo fijo de cambio (se queda en caja mañana)</td>
          <td style="padding:8px 12px;text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(formatEur(closure.fixedFloatEur))}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;font-size:13px;">Efectivo esperado en cajón (Fondo + Metálico)</td>
          <td style="padding:8px 12px;text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(formatEur(closure.expectedDrawerCashEur))}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;font-size:13px;">Efectivo contado (Arqueo físico)</td>
          <td style="padding:8px 12px;text-align:right;font-family:monospace;font-weight:700;">${escapeHtml(formatEur(closure.countedDrawerCashEur))}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;font-size:13px;">Estado de cuadre</td>
          <td style="padding:8px 12px;text-align:right;font-family:monospace;font-weight:700;color:${Math.abs(closure.varianceEur) < 0.005 ? '#047857' : '#b91c1c'};">${escapeHtml(balanceText)}</td>
        </tr>
        <tr>
          <td style="padding:8px 12px;font-size:13px;font-weight:700;">Efectivo neto a retirar (dejando ${escapeHtml(formatEur(closure.fixedFloatEur))})</td>
          <td style="padding:8px 12px;text-align:right;font-family:monospace;font-weight:800;font-size:15px;">${escapeHtml(formatEur(closure.cashToWithdrawEur))}</td>
        </tr>
      </table>

      <h3 style="margin:0 0 8px;font-size:14px;color:#111827;">Detalle de socios que han abonado hoy (${activeTx.length})</h3>
      <table style="width:100%;border-collapse:collapse;border:1px solid #e5e7eb;">
        <thead>
          <tr style="background:#f3f4f6;">
            <th style="padding:6px 8px;text-align:left;font-size:11px;">Hora</th>
            <th style="padding:6px 8px;text-align:left;font-size:11px;">Socio</th>
            <th style="padding:6px 8px;text-align:left;font-size:11px;">Concepto</th>
            <th style="padding:6px 8px;text-align:left;font-size:11px;">Pago</th>
            <th style="padding:6px 8px;text-align:right;font-size:11px;">Importe</th>
          </tr>
        </thead>
        <tbody>
          ${
            rowsHtml ||
            '<tr><td colspan="5" style="padding:10px;text-align:center;color:#6b7280;font-size:12px;">Sin cobros registrados en esta jornada.</td></tr>'
          }
        </tbody>
      </table>

      ${
        closure.notes
          ? `<p style="margin-top:14px;font-size:12px;color:#374151;"><strong>Observaciones:</strong> ${escapeHtml(closure.notes)}</p>`
          : ''
      }
      <p style="margin-top:16px;font-size:11px;color:#6b7280;">Se adjunta el libro Excel oficial (.xlsx) con 3 pestañas: Resumen Caja Z, Cobros y Socios e Histórico de Cierres Z. Copia respaldada en la nube de FitnessDreams.</p>
    </div>
  </div>`;
}

export async function sendZClosureEmailWithExcel(params: {
  recipients: string[];
  closure: DailyCashClosure;
  dayTransactions: AccountingTransaction[];
  excelArtifact: ClosureExcelArtifact;
  loginHintEmail?: string;
  accessToken?: string;
}): Promise<{ messageId: string }> {
  const cleanRecipients = params.recipients.map((e) => e.trim()).filter(Boolean);
  if (cleanRecipients.length === 0) {
    throw new Error('Debes indicar al menos un correo destinatario válido.');
  }

  let token = params.accessToken || cachedGmailAccessToken;
  if (!token) {
    token = await authorizeGmailSendAccess(params.loginHintEmail);
  }

  const subject = `Cierre Caja Z ${params.closure.closureNumber} (${params.closure.dateIso}) · Total ${formatEur(params.closure.totalSalesEur)} · FitnessDreams`;
  const boundary = `fd_z_boundary_${Date.now()}`;
  const htmlBody = buildClosureEmailHtml(params.closure, params.dayTransactions);

  const mimeMessage = [
    `To: ${cleanRecipients.join(', ')}`,
    `Subject: ${encodeMimeHeaderUtf8(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase6476(encodeBase64Utf8(htmlBody)),
    '',
    `--${boundary}`,
    `Content-Type: ${params.excelArtifact.mimeType}; name="${params.excelArtifact.filename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${params.excelArtifact.filename}"`,
    '',
    wrapBase6476(params.excelArtifact.base64),
    '',
    `--${boundary}--`,
  ].join('\r\n');

  const rawPayload = toBase64Url(mimeMessage);

  const doSend = async (accessToken: string): Promise<Response> => {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), GMAIL_SEND_TIMEOUT_MS);
    try {
      return await fetch('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ raw: rawPayload }),
        signal: controller.signal,
      });
    } catch (err) {
      if (err instanceof DOMException && err.name === 'AbortError') {
        throw new Error(
          'El servidor de Gmail tardó demasiado en responder (tiempo agotado). Inténtalo de nuevo desde el Historial de Cajas.'
        );
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  };

  let response = await doSend(token);

  // If cached token expired (401), clear cache and re-authorize once
  if (response.status === 401) {
    cachedGmailAccessToken = null;
    token = await authorizeGmailSendAccess(params.loginHintEmail);
    response = await doSend(token);
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gmail rechazó el envío (${response.status}). Verifica que tu cuenta Google tiene permiso de Gmail activo.${errText ? ` Detalle: ${errText.slice(0, 140)}` : ''}`
    );
  }

  const data = (await response.json()) as { id?: string };
  return { messageId: data.id || 'sent' };
}

