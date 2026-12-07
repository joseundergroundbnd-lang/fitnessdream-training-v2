import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
} from 'firebase/auth';
import QRCode from 'qrcode';
import { auth } from '../firebase';
import type { AccountingTransaction, DailyCashClosure, MemberInvoice } from '../types/gym';
import type { ClosureExcelArtifact } from '../utils/accountingExcel';
import { formatEur } from '../utils/accountingLogic';
import {
  buildGuestPassQrPayload,
  buildPrintableGuestPassHtml,
} from '../utils/guestPassLogic';
import { buildInvoiceHtmlDocument } from '../utils/invoiceTemplate';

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

/**
 * Sends an official gym invoice to a member's email via Gmail API,
 * including the formatted invoice inline and as a downloadable HTML attachment.
 */
export async function sendMemberInvoiceEmail(params: {
  recipientEmail: string;
  invoice: MemberInvoice;
  loginHintEmail?: string;
  accessToken?: string;
}): Promise<{ messageId: string }> {
  const cleanRecipient = params.recipientEmail.trim();
  if (!cleanRecipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanRecipient)) {
    throw new Error('Debes indicar un correo electrónico válido para el socio.');
  }

  let token = params.accessToken || cachedGmailAccessToken;
  if (!token) {
    token = await authorizeGmailSendAccess(params.loginHintEmail);
  }

  const { invoice } = params;
  const subject = `Factura ${invoice.invoiceNumber} · ${formatEur(invoice.totalEur)} · ${invoice.issuerName}`;
  const boundary = `fd_inv_boundary_${Date.now()}`;
  const invoiceHtml = buildInvoiceHtmlDocument(invoice);
  const safeFilename = `Factura-${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}-FitnessDreams.html`;

  const emailIntroHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;max-width:680px;margin:0 auto;color:#0f172a;background:#f8fafc;padding:24px;border-radius:14px;">
      <div style="background:#070b14;color:#fff;padding:22px 24px;border-radius:12px;border-bottom:4px solid #f59e0b;">
        <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#fbbf24;font-weight:700;">Factura Oficial · ${invoice.issuerName}</div>
        <h1 style="margin:6px 0 4px;font-size:22px;">Factura ${invoice.invoiceNumber}</h1>
        <p style="margin:0;font-size:13px;color:#cbd5e1;">Fecha: ${invoice.dateIso} · Concepto: ${invoice.concept}</p>
      </div>
      <div style="background:#fff;margin-top:16px;padding:18px 20px;border-radius:12px;border:1px solid #e2e8f0;">
        <p style="margin:0 0 12px;font-size:14px;">Hola <strong>${invoice.memberName}</strong>,</p>
        <p style="margin:0 0 14px;font-size:13.5px;color:#334155;">Adjuntamos tu factura oficial de <strong>${invoice.issuerName}</strong>. También la tienes guardada permanentemente en tu <strong>App de Socio → Mi Perfil → Pagos y Facturas</strong> para descargarla siempre que quieras.</p>
        <table style="width:100%;border-collapse:collapse;font-size:13px;margin:12px 0;">
          <tr><td style="padding:6px 0;color:#64748b;">Concepto</td><td style="padding:6px 0;text-align:right;font-weight:600;">${invoice.concept}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">Base imponible</td><td style="padding:6px 0;text-align:right;">${formatEur(invoice.subtotalBaseEur)}</td></tr>
          <tr><td style="padding:6px 0;color:#64748b;">IVA (${invoice.taxRatePct}%)</td><td style="padding:6px 0;text-align:right;">${formatEur(invoice.taxAmountEur)}</td></tr>
          <tr style="border-top:2px solid #0f172a;"><td style="padding:10px 0 4px;font-weight:800;font-size:15px;">TOTAL FACTURA</td><td style="padding:10px 0 4px;text-align:right;font-weight:800;font-size:16px;">${formatEur(invoice.totalEur)}</td></tr>
        </table>
        <p style="margin:12px 0 0;font-size:12px;color:#64748b;">Abre el archivo adjunto <strong>${safeFilename}</strong> para imprimirla o guardarla como PDF.</p>
      </div>
    </div>
  `;

  const mimeMessage = [
    `To: ${cleanRecipient}`,
    `Subject: ${encodeMimeHeaderUtf8(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${boundary}"`,
    '',
    `--${boundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase6476(encodeBase64Utf8(emailIntroHtml)),
    '',
    `--${boundary}`,
    `Content-Type: text/html; charset="UTF-8"; name="${safeFilename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${safeFilename}"`,
    '',
    wrapBase6476(encodeBase64Utf8(invoiceHtml)),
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
        throw new Error('Gmail tardó demasiado en responder al enviar la factura. Inténtalo de nuevo.');
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  };

  let response = await doSend(token);
  if (response.status === 401) {
    cachedGmailAccessToken = null;
    token = await authorizeGmailSendAccess(params.loginHintEmail);
    response = await doSend(token);
  }
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gmail rechazó el envío de la factura (${response.status}).${errText ? ` Detalle: ${errText.slice(0, 140)}` : ''}`
    );
  }
  const data = (await response.json()) as { id?: string };
  return { messageId: data.id || 'sent' };
}

/**
 * Sends a single-use 1-day Courtesy Guest Pass email with a real scannable PNG QR code
 * embedded inline (CID) plus a printable HTML pass card attachment via Gmail API.
 */
export async function sendGuestCourtesyPassEmail(params: {
  guestName: string;
  guestEmail: string;
  inviterName: string;
  passCode: string;
  qrPayload?: string;
  loginHintEmail?: string;
  accessToken?: string;
}): Promise<{ messageId: string }> {
  const cleanRecipient = params.guestEmail.trim().toLowerCase();
  if (!cleanRecipient || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanRecipient)) {
    throw new Error('Debes indicar un correo electrónico válido para el invitado.');
  }

  let token = params.accessToken || cachedGmailAccessToken;
  if (!token) {
    token = await authorizeGmailSendAccess(params.loginHintEmail);
  }

  const qrPayload = params.qrPayload || buildGuestPassQrPayload(params.passCode);
  const qrDataUrl = await QRCode.toDataURL(qrPayload, {
    width: 420,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#06080D', light: '#FFFFFF' },
  });
  const qrPngBase64 = qrDataUrl.replace(/^data:image\/png;base64,/, '');

  const printableHtml = buildPrintableGuestPassHtml({
    guestName: params.guestName,
    guestEmail: cleanRecipient,
    inviterName: params.inviterName,
    passCode: params.passCode,
    qrDataUrl,
  });

  const subject = `Tu Pase QR de Cortesía (1 día · 1 uso) · FitnessDreams Benidorm (${params.passCode})`;
  const mixedBoundary = `fd_guest_mixed_${Date.now()}`;
  const relatedBoundary = `fd_guest_rel_${Date.now()}`;
  const safeFilename = `Pase-Cortesia-${params.passCode.replace(/[^a-zA-Z0-9_-]/g, '_')}-FitnessDreams.html`;
  const qrFilename = `QR-${params.passCode.replace(/[^a-zA-Z0-9_-]/g, '_')}.png`;

  const emailHtml = `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;max-width:620px;margin:0 auto;color:#f8fafc;background:#06080d;padding:24px;border-radius:16px;">
      <div style="background:#0d121b;padding:24px;border-radius:14px;border:2px solid #00a8ff;text-align:center;">
        <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#33c1ff;font-weight:800;">
          FitnessDreams Benidorm · Pase de Cortesía Oficial
        </div>
        <h1 style="margin:8px 0 6px;font-size:24px;color:#ffffff;">¡Bienvenido/a, ${params.guestName}!</h1>
        <p style="margin:0 0 18px;font-size:14px;color:#cbd5e1;line-height:1.5;">
          <strong>${params.inviterName}</strong> te ha invitado a disfrutar de <strong>1 día gratis</strong> en nuestras instalaciones de FitnessDreams Benidorm.
        </p>
        <div style="display:inline-block;background:#ffffff;padding:14px;border-radius:14px;margin:0 auto 14px;">
          <img src="cid:guestqr@fitnessdreams" width="210" height="210" alt="Código QR Pase Cortesía ${params.passCode}" style="display:block;" />
        </div>
        <div style="font-family:ui-monospace,monospace;font-size:20px;font-weight:800;color:#33c1ff;letter-spacing:0.08em;margin-bottom:14px;">
          ${params.passCode}
        </div>
        <div style="background:#06080d;border:1px solid rgba(255,255,255,0.12);border-radius:10px;padding:12px 14px;text-align:left;font-size:13px;color:#cbd5e1;line-height:1.6;">
          <div><strong>Invitado/a:</strong> ${params.guestName}</div>
          <div><strong>Socio que invita:</strong> ${params.inviterName}</div>
          <div><strong>Acceso:</strong> Escanea este QR en el torno o muéstralo en Recepción</div>
          <div><strong>Validez:</strong> 1 día · <strong>QR de un solo uso</strong> (se desactiva tras entrar)</div>
        </div>
        <p style="margin:14px 0 0;font-size:12px;color:#fbbf24;font-weight:700;">
          Si te gusta el club y decides hacerte socio, ¡dilo en Recepción para que ${params.inviterName} reciba sus puntos de agradecimiento!
        </p>
      </div>
    </div>
  `;

  const mimeMessage = [
    `To: ${cleanRecipient}`,
    `Subject: ${encodeMimeHeaderUtf8(subject)}`,
    'MIME-Version: 1.0',
    `Content-Type: multipart/mixed; boundary="${mixedBoundary}"`,
    '',
    `--${mixedBoundary}`,
    `Content-Type: multipart/related; boundary="${relatedBoundary}"`,
    '',
    `--${relatedBoundary}`,
    'Content-Type: text/html; charset="UTF-8"',
    'Content-Transfer-Encoding: base64',
    '',
    wrapBase6476(encodeBase64Utf8(emailHtml)),
    '',
    `--${relatedBoundary}`,
    `Content-Type: image/png; name="${qrFilename}"`,
    'Content-Transfer-Encoding: base64',
    'Content-ID: <guestqr@fitnessdreams>',
    `Content-Disposition: inline; filename="${qrFilename}"`,
    '',
    wrapBase6476(qrPngBase64),
    '',
    `--${relatedBoundary}--`,
    '',
    `--${mixedBoundary}`,
    `Content-Type: text/html; charset="UTF-8"; name="${safeFilename}"`,
    'Content-Transfer-Encoding: base64',
    `Content-Disposition: attachment; filename="${safeFilename}"`,
    '',
    wrapBase6476(encodeBase64Utf8(printableHtml)),
    '',
    `--${mixedBoundary}--`,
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
        throw new Error('Gmail tardó demasiado en responder al enviar el pase QR. Inténtalo de nuevo.');
      }
      throw err;
    } finally {
      window.clearTimeout(timer);
    }
  };

  let response = await doSend(token);
  if (response.status === 401) {
    cachedGmailAccessToken = null;
    token = await authorizeGmailSendAccess(params.loginHintEmail);
    response = await doSend(token);
  }
  if (!response.ok) {
    const errText = await response.text().catch(() => '');
    throw new Error(
      `Gmail rechazó el envío del pase QR (${response.status}).${errText ? ` Detalle: ${errText.slice(0, 140)}` : ''}`
    );
  }
  const data = (await response.json()) as { id?: string };
  return { messageId: data.id || 'sent' };
}



