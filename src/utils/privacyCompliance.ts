import type {
  AccountingTransaction,
  CompletedWorkout,
  GymClassSession,
  MemberInvoice,
  MemberPrivacyConsents,
  MemberProfile,
  PrivacyArcoRightType,
} from '../types/gym';
import { BULL_AVATAR_URL } from '../data/seedData';

export const CURRENT_PRIVACY_POLICY_VERSION = '2026.1-RGPD-ES';
export const PRIVACY_CONTROLLER_NAME = 'Fitnessdreambenidorm S.L.';
export const PRIVACY_CONTROLLER_EMAIL = 'fitnessdreamsbenidorm@gmail.com';
export const PRIVACY_CONTROLLER_ADDRESS =
  'Avinguda Alfonso Puchades, 25, Local Perez Pascual, 03502 Benidorm, Alicante';
export const AEPD_WEBSITE_URL = 'https://www.aepd.es';

const SAFE_DATA_IMAGE_REGEX = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i;

/**
 * Escapes untrusted strings before embedding in downloadable/printable HTML documents.
 */
export function escapeHtmlText(raw: string): string {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Validates that an avatar or image URL uses only safe schemes (local relative asset,
 * HTTPS, or strict JPEG/PNG/WebP base64 data URI) — blocking javascript:, SVG/HTML data URIs, etc.
 */
export function isSafeImageUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed || trimmed.length > 250000) return false;
  if (trimmed.startsWith('/')) {
    return trimmed.length <= 512 && /^\/[a-zA-Z0-9._-][a-zA-Z0-9._/-]*$/.test(trimmed);
  }
  if (trimmed.startsWith('https://')) {
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:';
    } catch {
      return false;
    }
  }
  return SAFE_DATA_IMAGE_REGEX.test(trimmed);
}

export function sanitizeAvatarUrl(
  rawUrl: string | undefined | null,
  fallbackUrl: string = BULL_AVATAR_URL
): string {
  if (rawUrl && isSafeImageUrl(rawUrl)) {
    return rawUrl.trim();
  }
  return fallbackUrl;
}

/**
 * Detects whether a member is using a real uploaded/captured photo instead of the default Toro avatar.
 */
export function isRealUploadedMemberPhoto(avatarUrl: string | undefined | null): boolean {
  if (!avatarUrl) return false;
  const trimmed = avatarUrl.trim();
  if (!trimmed) return false;
  if (trimmed === BULL_AVATAR_URL) return false;
  if (trimmed.includes('toro_avatar') || trimmed.includes('toro-avatar') || trimmed.includes('logo')) {
    return false;
  }
  return trimmed.startsWith('data:image/') || trimmed.startsWith('https://');
}

export function createPrivacyConsentsRecord(params: {
  privacyPolicyAccepted: boolean;
  ageConfirmed14Plus: boolean;
  internalPhotoConsent: boolean;
  socialMediaImageConsent: boolean;
  marketingConsent: boolean;
  source?: 'app-socio' | 'recepcion';
  existingAcceptedAtIso?: string;
  now?: Date;
}): MemberPrivacyConsents {
  const nowIso = (params.now ?? new Date()).toISOString();
  return {
    policyVersion: CURRENT_PRIVACY_POLICY_VERSION,
    privacyPolicyAccepted: Boolean(params.privacyPolicyAccepted),
    ageConfirmed14Plus: Boolean(params.ageConfirmed14Plus),
    internalPhotoConsent: Boolean(params.internalPhotoConsent),
    socialMediaImageConsent: Boolean(params.socialMediaImageConsent),
    marketingConsent: Boolean(params.marketingConsent),
    acceptedAtIso: params.existingAcceptedAtIso || nowIso,
    updatedAtIso: nowIso,
    source: params.source ?? 'app-socio',
  };
}

export function parsePrivacyConsents(raw: unknown): MemberPrivacyConsents | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const obj = raw as Record<string, unknown>;
  if (
    typeof obj.policyVersion !== 'string' ||
    typeof obj.privacyPolicyAccepted !== 'boolean' ||
    typeof obj.ageConfirmed14Plus !== 'boolean'
  ) {
    return undefined;
  }
  return {
    policyVersion: obj.policyVersion.slice(0, 32),
    privacyPolicyAccepted: obj.privacyPolicyAccepted,
    ageConfirmed14Plus: obj.ageConfirmed14Plus,
    internalPhotoConsent: Boolean(obj.internalPhotoConsent),
    socialMediaImageConsent: Boolean(obj.socialMediaImageConsent),
    marketingConsent: Boolean(obj.marketingConsent),
    acceptedAtIso:
      typeof obj.acceptedAtIso === 'string' && obj.acceptedAtIso.length >= 10
        ? obj.acceptedAtIso.slice(0, 40)
        : new Date().toISOString(),
    updatedAtIso:
      typeof obj.updatedAtIso === 'string' && obj.updatedAtIso.length >= 10
        ? obj.updatedAtIso.slice(0, 40)
        : new Date().toISOString(),
    source: obj.source === 'recepcion' ? 'recepcion' : 'app-socio',
  };
}

export function hasRequiredPrivacyConsents(
  consents: MemberPrivacyConsents | undefined | null
): boolean {
  return Boolean(consents?.privacyPolicyAccepted && consents?.ageConfirmed14Plus);
}

/**
 * Computes the legal 30-day response deadline (Art. 12.3 RGPD) from a given date.
 */
export function computeArcoDeadlineIso(baseDate: Date = new Date()): string {
  const deadline = new Date(baseDate.getTime());
  deadline.setDate(deadline.getDate() + 30);
  const y = deadline.getFullYear();
  const m = String(deadline.getMonth() + 1).padStart(2, '0');
  const d = String(deadline.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatShortSpanishDateFromIso(iso: string | undefined): string {
  if (!iso) return '—';
  const datePart = iso.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return datePart;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export const ARCO_RIGHT_LABELS: Record<PrivacyArcoRightType, { title: string; summary: string }> = {
  acceso: {
    title: 'Derecho de Acceso (Art. 15 RGPD)',
    summary: 'Confirmar qué datos personales tratamos y recibir copia íntegra.',
  },
  rectificacion: {
    title: 'Derecho de Rectificación (Art. 16 RGPD)',
    summary: 'Corregir datos inexactos o incompletos en tu ficha de socio.',
  },
  supresion: {
    title: 'Derecho de Supresión / Olvido (Art. 17 RGPD)',
    summary: 'Eliminar tus datos y foto cuando finalice la relación (salvo facturas legales 4-6 años).',
  },
  oposicion: {
    title: 'Derecho de Oposición (Art. 21 RGPD)',
    summary: 'Oponerte a cualquier uso de tu imagen en redes o comunicaciones promocionales.',
  },
  portabilidad: {
    title: 'Derecho de Portabilidad (Art. 20 RGPD)',
    summary: 'Descargar tus datos en formato JSON estructurado de lectura mecánica.',
  },
  limitacion: {
    title: 'Derecho de Limitación (Art. 18 RGPD)',
    summary: 'Restringir temporalmente el tratamiento de tus datos mientras se verifica una solicitud.',
  },
};

export interface MemberDataPortabilityExport {
  schemaVersion: string;
  exportedAtIso: string;
  controller: {
    name: string;
    email: string;
    address: string;
    supervisoryAuthority: string;
  };
  memberIdentity: {
    memberCode: string;
    memberNumber?: number;
    name: string;
    alias: string;
    email: string;
    phone: string;
    goal: string;
    tier: string;
    feeStatus: string;
    paidUntilDateIso?: string;
    lockerNumber?: number;
    hasRealProfilePhoto: boolean;
  };
  privacyConsents: MemberPrivacyConsents | null;
  loyaltyPoints: number;
  completedWorkouts: CompletedWorkout[];
  bookedClasses: Array<{
    id: string;
    title: string;
    discipline: string;
    day: string;
    time: string;
  }>;
  paymentsHistory: AccountingTransaction[];
  invoicesHistory: MemberInvoice[];
  legalRetentionNotice: string;
}

export function buildMemberDataPortabilityExport(params: {
  member: MemberProfile;
  completedWorkouts: CompletedWorkout[];
  classes: GymClassSession[];
  transactions: AccountingTransaction[];
  invoices: MemberInvoice[];
}): MemberDataPortabilityExport {
  const { member, completedWorkouts, classes, transactions, invoices } = params;
  return {
    schemaVersion: CURRENT_PRIVACY_POLICY_VERSION,
    exportedAtIso: new Date().toISOString(),
    controller: {
      name: PRIVACY_CONTROLLER_NAME,
      email: PRIVACY_CONTROLLER_EMAIL,
      address: PRIVACY_CONTROLLER_ADDRESS,
      supervisoryAuthority: `Agencia Española de Protección de Datos (AEPD) — ${AEPD_WEBSITE_URL}`,
    },
    memberIdentity: {
      memberCode: member.founderNumber,
      memberNumber: member.memberNumber,
      name: member.name,
      alias: member.alias,
      email: member.email,
      phone: member.phone,
      goal: member.goal,
      tier: member.tier,
      feeStatus: member.feeStatus,
      paidUntilDateIso: member.paidUntilDateIso,
      lockerNumber: member.lockerNumber,
      hasRealProfilePhoto: isRealUploadedMemberPhoto(member.avatarUrl),
    },
    privacyConsents: member.privacyConsents ?? null,
    loyaltyPoints: member.loyaltyPoints,
    completedWorkouts,
    bookedClasses: classes
      .filter((c) => c.isBookedByUser)
      .map((c) => ({
        id: c.id,
        title: c.title,
        discipline: c.discipline,
        day: c.day,
        time: c.time,
      })),
    paymentsHistory: transactions,
    invoicesHistory: invoices,
    legalRetentionNotice:
      'Conforme al RGPD (UE 2016/679) y la LOPDGDD (LO 3/2018), puedes solicitar la rectificación o supresión de tus datos en cualquier momento. Las facturas y justificantes contables emitidos deben conservarse bloqueados entre 4 y 6 años por obligación legal fiscal y mercantil (Art. 30 Código de Comercio y Ley General Tributaria).',
  };
}

export function downloadMemberDataPortabilityJson(exportData: MemberDataPortabilityExport): void {
  const safeCode = (exportData.memberIdentity.memberCode || 'SOCIO').replace(/[^a-zA-Z0-9_-]/g, '_');
  const datePart = exportData.exportedAtIso.slice(0, 10);
  const blob = new Blob([JSON.stringify(exportData, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `Mis-Datos-RGPD-${safeCode}-${datePart}.json`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/**
 * Generates an official printable Spanish RGPD + LO 1/1982 Image Release Consent Sheet
 * for handwritten signature at reception desk (proactive accountability, Art. 5.2 RGPD).
 */
export function buildPrintableRgpdConsentSheetHtml(params: {
  memberName: string;
  memberCode?: string;
  memberEmail?: string;
  memberPhone?: string;
  issuerCif?: string;
  internalPhotoConsent?: boolean;
  socialMediaImageConsent?: boolean;
  marketingConsent?: boolean;
  dateIso?: string;
}): string {
  const dateLabel = formatShortSpanishDateFromIso(
    params.dateIso || new Date().toISOString().slice(0, 10)
  );
  const cifText = params.issuerCif?.trim()
    ? escapeHtmlText(params.issuerCif.trim())
    : 'Pendiente de completar CIF/NIF por Dirección';

  const checkBox = (checked?: boolean) => (checked ? '&#9745;' : '&#9744;');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hoja de Consentimiento RGPD y Cesión de Imagen · ${escapeHtmlText(PRIVACY_CONTROLLER_NAME)}</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 24px 16px;
      background: #f1f5f9;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      font-size: 12.5px;
      line-height: 1.5;
    }
    .sheet {
      max-width: 780px;
      margin: 0 auto;
      background: #ffffff;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 28px 32px;
    }
    .header {
      border-bottom: 3px solid #0f172a;
      padding-bottom: 14px;
      margin-bottom: 18px;
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 16px;
    }
    h1 { margin: 0 0 4px; font-size: 19px; color: #0f172a; }
    h2 { margin: 18px 0 8px; font-size: 13.5px; text-transform: uppercase; letter-spacing: 0.05em; color: #0f172a; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .meta { font-size: 11.5px; color: #475569; margin: 0; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0 14px; }
    th, td { border: 1px solid #cbd5e1; padding: 7px 10px; text-align: left; vertical-align: top; font-size: 11.5px; }
    th { background: #f8fafc; width: 28%; color: #1e293b; font-weight: 700; }
    .member-box {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 8px 16px;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 12px 14px;
      margin-bottom: 14px;
    }
    .consent-item {
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 10px 12px;
      margin-bottom: 8px;
      background: #ffffff;
    }
    .consent-item strong { color: #0f172a; }
    .box-symbol { font-size: 16px; margin-right: 6px; vertical-align: middle; }
    .signatures {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 24px;
      margin-top: 26px;
    }
    .sig-line {
      border-top: 1px solid #334155;
      padding-top: 6px;
      margin-top: 46px;
      font-size: 11px;
      color: #475569;
    }
    .print-bar {
      max-width: 780px;
      margin: 0 auto 12px;
      text-align: right;
    }
    .print-btn {
      background: #0f172a;
      color: #fbbf24;
      border: none;
      border-radius: 8px;
      padding: 9px 16px;
      font-weight: 700;
      cursor: pointer;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { border: none; padding: 0; }
      .print-bar { display: none; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <button class="print-btn" onclick="window.print()">Imprimir / Guardar en PDF</button>
  </div>
  <main class="sheet">
    <header class="header">
      <div>
        <h1>${escapeHtmlText(PRIVACY_CONTROLLER_NAME)}</h1>
        <p class="meta"><strong>CLÁUSULA INFORMATIVA RGPD / LOPDGDD Y CONSENTIMIENTO DE IMAGEN</strong></p>
        <p class="meta">Versión ${escapeHtmlText(CURRENT_PRIVACY_POLICY_VERSION)} · ${escapeHtmlText(PRIVACY_CONTROLLER_ADDRESS)} · CIF/NIF: ${cifText}</p>
      </div>
      <div style="text-align:right;">
        <p class="meta"><strong>Fecha:</strong> ${escapeHtmlText(dateLabel)}</p>
        ${params.memberCode ? `<p class="meta"><strong>Nº Socio:</strong> ${escapeHtmlText(params.memberCode)}</p>` : ''}
      </div>
    </header>

    <div class="member-box">
      <div><strong>Nombre y Apellidos:</strong> ${escapeHtmlText(params.memberName || '________________________________')}</div>
      <div><strong>DNI / NIE (opcional si solicita factura):</strong> _______________________</div>
      <div><strong>Email:</strong> ${escapeHtmlText(params.memberEmail || '________________________________')}</div>
      <div><strong>Teléfono:</strong> ${escapeHtmlText(params.memberPhone || '________________________')}</div>
    </div>

    <h2>1. Información Básica sobre Protección de Datos (Capa 1 · Art. 13 RGPD)</h2>
    <table>
      <tr>
        <th>Responsable del Tratamiento</th>
        <td><strong>${escapeHtmlText(PRIVACY_CONTROLLER_NAME)}</strong> · CIF/NIF: ${cifText} · ${escapeHtmlText(PRIVACY_CONTROLLER_ADDRESS)} · Contacto privacidad: <strong>${escapeHtmlText(PRIVACY_CONTROLLER_EMAIL)}</strong></td>
      </tr>
      <tr>
        <th>Finalidades del Tratamiento</th>
        <td>1) Alta, gestión administrativa, cobro de cuotas, alquiler de taquillas y acceso mediante código QR personal (no biométrico). 2) Planificación de entrenamientos y reservas de clases en la App. 3) Solo si marcas la casilla voluntaria: foto de identificación interna, difusión de imagen en redes sociales del club y/o promociones.</td>
      </tr>
      <tr>
        <th>Legitimación (Base Jurídica)</th>
        <td>Ejecución del contrato de membresía (Art. 6.1.b RGPD), cumplimiento de obligaciones fiscales y contables (Art. 6.1.c RGPD) y consentimiento explícito, granular y revocable del interesado para foto, redes sociales o publicidad (Art. 6.1.a RGPD y Ley Orgánica 1/1982).</td>
      </tr>
      <tr>
        <th>Destinatarios y Encargados</th>
        <td>No se ceden datos a terceros salvo obligación legal (Agencia Tributaria/bancos). La App utiliza infraestructura segura en la nube de Google Firebase / Google Cloud bajo garantías del RGPD y Cláusulas Contractuales Tipo de la UE.</td>
      </tr>
      <tr>
        <th>Plazos de Conservación</th>
        <td>Mientras se mantenga la condición de socio. Tras la baja, los datos identificativos se suprimen o bloquean y las facturas/cobros se conservan bloqueados 4 a 6 años por obligación fiscal y mercantil.</td>
      </tr>
      <tr>
        <th>Derechos ARCO-POL y AEPD</th>
        <td>Puedes ejercer gratis Acceso, Rectificación, Supresión, Oposición, Portabilidad y Limitación desde tu App (Perfil → Privacidad y RGPD) o escribiendo a <strong>${escapeHtmlText(PRIVACY_CONTROLLER_EMAIL)}</strong>. Tienes derecho a reclamar ante la AEPD (<strong>www.aepd.es</strong>).</td>
      </tr>
    </table>

    <h2>2. Consentimientos Granulares y Voluntarios (Marcar solo los deseados)</h2>

    <div class="consent-item">
      <span class="box-symbol">${checkBox(true)}</span>
      <strong>[OBLIGATORIO] Información de Privacidad y Edad Mínima (Art. 7 LOPDGDD):</strong> Confirmo haber recibido la información sobre protección de datos y ser mayor de 14 años (o contar con firma de padre/madre/tutor legal abajo).
    </div>

    <div class="consent-item">
      <span class="box-symbol">${checkBox(params.internalPhotoConsent)}</span>
      <strong>[OPCIONAL] Foto de Perfil para Identificación Interna (Recepción / Torno QR):</strong> Autorizo el uso de mi fotografía únicamente en mi ficha interna del club para evitar usos fraudulentos del pase QR. Sé que es voluntario y puedo usar el Avatar Toro o borrar mi foto en cualquier momento.
    </div>

    <div class="consent-item">
      <span class="box-symbol">${checkBox(params.socialMediaImageConsent)}</span>
      <strong>[OPCIONAL] Cesión de Imagen en Redes Sociales y Web del Club (LO 1/1982):</strong> Autorizo de forma gratuita y revocable en cualquier momento que mi imagen pueda aparecer en fotografías o vídeos (Instagram, Reels, web o tablón del club) grabados en entrenamientos o eventos de FitnessDreams Benidorm. <em>Si NO marcas esta casilla, tu ficha mostrará el aviso «NO GRABAR».</em>
    </div>

    <div class="consent-item">
      <span class="box-symbol">${checkBox(params.marketingConsent)}</span>
      <strong>[OPCIONAL] Comunicaciones Comerciales y Promociones (LSSI-CE):</strong> Autorizo recibir avisos de promociones, eventos especiales o novedades comerciales del club.
    </div>

    <div class="signatures">
      <div>
        <div class="sig-line">
          Firma del Socio/a (o Padre/Madre/Tutor legal si es menor de 14 años)<br />
          Nombre y DNI si es tutor: __________________________
        </div>
      </div>
      <div>
        <div class="sig-line">
          Recibido por Recepción / Dirección · ${escapeHtmlText(PRIVACY_CONTROLLER_NAME)}<br />
          Fecha: ${escapeHtmlText(dateLabel)}
        </div>
      </div>
    </div>
  </main>
</body>
</html>`;
}
