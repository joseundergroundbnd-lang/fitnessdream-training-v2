import {
  BULL_AVATAR_URL,
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_MANCUERNAS_AVATAR,
  TORO_PREMIUM_AVATAR,
} from '../data/seedData';
import { LOGO_FULL_JPG_URL, LOGO_NAVBAR_JPG_URL } from './logoBenidormVectorExport';

export const TORO_OFICINISTA_AVATAR =
  '/src/assets/images/toro_oficinista_direccion_1796995871186.jpg';

export const STITCH_MEDIA_PACK = [
  {
    id: 'toro-oficinista',
    role: 'App Dirección, Recepción y TPV',
    title: 'Toro Oficinista',
    url: TORO_OFICINISTA_AVATAR,
    filename: 'toro-oficinista-direccion-fitnessdreams.jpg',
  },
  {
    id: 'toro-socio',
    role: 'App de Socios y Comunidad',
    title: 'Toro Socio (Campeón)',
    url: TORO_PREMIUM_AVATAR,
    filename: 'toro-socio-fitnessdreams.jpg',
  },
  {
    id: 'toro-coach',
    role: 'App Coaches Musculación',
    title: 'Toro Coach (Mancuernas)',
    url: TORO_MANCUERNAS_AVATAR,
    filename: 'toro-coach-fitnessdreams.jpg',
  },
  {
    id: 'toro-jiujitsu',
    role: 'App Disciplina Jiu-Jitsu',
    title: 'Toro Jiu-Jitsu',
    url: TORO_JIUJITSU_AVATAR,
    filename: 'toro-jiujitsu-fitnessdreams.jpg',
  },
  {
    id: 'toro-boxeo',
    role: 'App Disciplina Boxeo',
    title: 'Toro Boxeador',
    url: TORO_BOXEO_AVATAR,
    filename: 'toro-boxeador-fitnessdreams.jpg',
  },
  {
    id: 'logo-benidorm',
    role: 'Marca Corporativa Oficial',
    title: 'Logo FitnessDreams Benidorm',
    url: LOGO_FULL_JPG_URL,
    filename: 'logo-fitnessdreams-benidorm-hd.jpg',
  },
] as const;

export type CommercialModelId = 'pago-unico' | 'saas-mensual' | 'hibrido';

export interface LaunchBudgetRow {
  concept: string;
  phase: 'Enero (Apertura)' | 'Febrero (Tiendas)' | 'Opcional Hardware';
  initialEur: string;
  monthlyEur: string;
  notes: string;
}

export interface MarketCompetitorRow {
  brand: string;
  monthlyPrice: string;
  setupFee: string;
  whiteLabelApp: string;
  posAndAccess: string;
  weaknessOrEdge: string;
  isOurs?: boolean;
}

export interface CommercialModelSpec {
  id: CommercialModelId;
  code: string;
  title: string;
  subtitle: string;
  recommended?: boolean;
  setupPriceRange: string;
  monthlyPriceRange: string;
  changesPolicy: string;
  setupAvgEur: number;
  monthlyAvgEur: number;
  avgAnnualExtrasEur: number;
  cloudCostPerClubMonthlyEur: number;
  pros: string[];
  cons: string[];
  bestFor: string;
}

export interface CommercialSimulationResult {
  modelId: CommercialModelId;
  clubs: number;
  year1GrossEur: number;
  year3GrossEur: number;
  monthlyRecurringEur: number;
  year1CloudCostEur: number;
  year1NetEur: number;
  year3NetEur: number;
  grossMarginPct: number;
}

export const DOSSIER_BRAND_ASSETS = {
  logoFullUrl: LOGO_FULL_JPG_URL,
  logoNavbarUrl: LOGO_NAVBAR_JPG_URL,
  toroHeroUrl: TORO_PREMIUM_AVATAR,
  toroActionUrl: TORO_MANCUERNAS_AVATAR,
  toroClubUrl: BULL_AVATAR_URL,
};

export const STORE_LAUNCH_STEPS = [
  {
    step: '01',
    title: 'Cuenta Google Play Console (Organización)',
    timing: 'Semana 1 de Febrero · 23 € pago único ($25)',
    detail:
      'Registrar la cuenta a nombre de la sociedad/autónomo con número D-U-N-S gratuito. Las cuentas de organización evitan el requisito de 12–20 testers cerrados durante 14 días que Google exige a cuentas personales.',
  },
  {
    step: '02',
    title: 'Cuenta Apple Developer Program',
    timing: 'Semana 1–2 de Febrero · 92 €/año ($99/año)',
    detail:
      'Alta corporativa con CIF y número D-U-N-S (verificación telefónica de Apple en 5–10 días). Permite publicar la app con nuestro nombre oficial "FitnessDreams Benidorm" en el App Store de iPhone.',
  },
  {
    step: '03',
    title: 'Empaquetado nativo con Capacitor (mismo código)',
    timing: 'Semana 2 de Febrero · 2–3 días técnicos',
    detail:
      'Envolvemos nuestra app React/Vite actual con Capacitor para generar el paquete Android (.aab) y el proyecto iOS (Xcode/Codemagic). Así mantenemos un único código fuente para Web, Android y iPhone.',
  },
  {
    step: '04',
    title: 'Requisitos obligatorios de Apple y Google',
    timing: 'Semana 3 de Febrero · Revisión legal y gráfica',
    detail:
      'URL pública de Política de Privacidad (RGPD), botón de eliminación de cuenta de socio dentro de la app, capturas de pantalla oficiales en alta resolución y credenciales de prueba para los revisores.',
  },
  {
    step: '05',
    title: 'Publicación en tiendas y actualización sin fricción',
    timing: 'Finales de Febrero · Aprobación en 2–7 días',
    detail:
      'Solo subimos la App de Socios a tiendas públicas. Dirección, TPV, Lector QR y Apps de Coaches continúan en web/PWA privada con acceso inmediato y cero esperas de revisión.',
  },
];

export const LAUNCH_BUDGET_ROWS: LaunchBudgetRow[] = [
  {
    concept: 'Dominio propio (.es / .com) + SSL',
    phase: 'Enero (Apertura)',
    initialEur: '12 €',
    monthlyEur: '1 €/mes',
    notes: 'Ej. app.fitnessdreamsbenidorm.es · Imagen profesional desde el día 1',
  },
  {
    concept: 'Hosting web profesional (Vercel Pro)',
    phase: 'Enero (Apertura)',
    initialEur: '0 €',
    monthlyEur: '19 €/mes',
    notes: 'Obligatorio para uso comercial con alta disponibilidad y velocidad CDN',
  },
  {
    concept: 'Base de datos y accesos en tiempo real (Firebase Blaze)',
    phase: 'Enero (Apertura)',
    initialEur: '0 €',
    monthlyEur: '5 – 25 €/mes',
    notes: 'Pago por uso real (cubre de sobra 300–600 socios, accesos QR, TPV y chat)',
  },
  {
    concept: 'Google Play Console (Android · Empresa)',
    phase: 'Febrero (Tiendas)',
    initialEur: '23 €',
    monthlyEur: '0 €/mes',
    notes: 'Pago único de por vida ($25 USD)',
  },
  {
    concept: 'Apple Developer Program (iOS · App Store)',
    phase: 'Febrero (Tiendas)',
    initialEur: '92 €',
    monthlyEur: '8 €/mes (eq.)',
    notes: 'Renovación anual oficial de Apple ($99 USD/año)',
  },
  {
    concept: 'Compilación nube iOS (Codemagic) si no hay Mac propio',
    phase: 'Febrero (Tiendas)',
    initialEur: '0 €',
    monthlyEur: '0 €/mes',
    notes: 'Plan gratuito de 500 min/mes suficiente para generar los builds de iPhone',
  },
  {
    concept: 'Hardware fijo Entrada + Salida (2 lectores QR + relés 12V)',
    phase: 'Opcional Hardware',
    initialEur: '450 – 900 €',
    monthlyEur: '0 €/mes',
    notes: 'Lectores fijos Wiegand/USB + relé contacto seco para abrir puerta/torno',
  },
];

export const SPAIN_MARKET_BENCHMARK: MarketCompetitorRow[] = [
  {
    brand: 'Trainingym',
    monthlyPrice: '189 – 319 €/mes',
    setupFee: '99 – 580 €',
    whiteLabelApp: 'Sí (solo desde Plan Pro)',
    posAndAccess: 'Módulos adicionales según tarifa',
    weaknessOrEdge:
      'Referente en España, pero caro para clubes medianos; sin mapa interactivo propio, gamificación por avatar ni estudio de cartelería.',
  },
  {
    brand: 'Virtuagym',
    monthlyPrice: '180 – 350+ €/mes',
    setupFee: 'Bajo presupuesto',
    whiteLabelApp: 'Sí (paquete PRO+)',
    posAndAccess: 'Modular (suma por extra)',
    weaknessOrEdge:
      'Tarificación por bloques que dispara la factura al sumar app marca blanca, control de accesos y facturación completa.',
  },
  {
    brand: 'TIMP',
    monthlyPrice: '85 – 250 €/mes',
    setupFee: '0 € (perm. 3 meses)',
    whiteLabelApp: 'Básica / limitada',
    posAndAccess: 'Básico (sin TPV avanzado)',
    weaknessOrEdge:
      'Muy usado en estudios pequeños y pilates, pero corto para un gimnasio completo con musculación, tornos, TPV Cierre Z y comunidad.',
  },
  {
    brand: 'Resawod',
    monthlyPrice: '72 – 115 €/mes',
    setupFee: '0 €',
    whiteLabelApp: 'No (app genérica)',
    posAndAccess: 'Enfocado a boxes CrossFit',
    weaknessOrEdge:
      'El socio descarga la app de Resawod, no la marca del gimnasio. No sirve para posicionamiento de club premium.',
  },
  {
    brand: 'Suite FitnessDreams (Nuestra Plataforma)',
    monthlyPrice: '139 – 219 €/mes',
    setupFee: '590 – 990 €',
    whiteLabelApp: 'Sí · 100% Marca Propia + Avatar',
    posAndAccess: 'Incluido: TPV, Facturas, Cierre Z, QR Entrada/Salida y Aforo',
    weaknessOrEdge:
      'Todo-en-uno real: App Socio + Retos Gym Bro + Mapa Interactivo + Apps Independientes por Coach + Dirección + Vinilos/Cartelería.',
    isOurs: true,
  },
];

export const COMMERCIAL_MODELS: CommercialModelSpec[] = [
  {
    id: 'pago-unico',
    code: 'OPCIÓN A',
    title: 'Licencia Pago Único (Sin cuota mensual)',
    subtitle: 'Venta cerrada llave en mano + bolsa de cambios bajo demanda',
    setupPriceRange: '3.500 € – 6.900 €',
    monthlyPriceRange: '0 €/mes',
    changesPolicy: '65 €/hora · Cambios menores 75 € · Actualización anual tiendas 300 €',
    setupAvgEur: 5200,
    monthlyAvgEur: 0,
    avgAnnualExtrasEur: 480,
    cloudCostPerClubMonthlyEur: 0,
    pros: [
      'Liquidez inmediata desde el primer mes (recupera inversión con 1–2 ventas).',
      'Atractivo para dueños de gimnasio que rechazan pagar cuotas mensuales fijas.',
      'La infraestructura (Firebase/Vercel/Apple/Google) va a nombre y tarjeta del cliente.',
    ],
    cons: [
      'Ingresos no recurrentes: cada mes empiezas de cero en facturación.',
      'Fricción comercial cada vez que el cliente pide cambiar un color, tarifa o texto y hay que pasarle factura.',
      'Menor valor de empresa a medio plazo comparado con ingresos recurrentes (MRR).',
    ],
    bestFor: 'Clubes solventes que quieren ser propietarios de su instancia sin ataduras mensuales.',
  },
  {
    id: 'saas-mensual',
    code: 'OPCIÓN B · RECOMENDADA',
    title: 'Suscripción SaaS con Cambios Incluidos',
    subtitle: 'Alta de personalización + cuota mensual predecible y escalable',
    recommended: true,
    setupPriceRange: '590 € – 990 €',
    monthlyPriceRange: '139 € – 219 €/mes',
    changesPolicy:
      'Incluido: nube, soporte, updates iOS/Android y hasta 2h/mes de cambios estéticos/tarifas (desarrollos grandes aparte)',
    setupAvgEur: 790,
    monthlyAvgEur: 219,
    avgAnnualExtrasEur: 0,
    cloudCostPerClubMonthlyEur: 18,
    pros: [
      'Barrera de entrada muy baja para cerrar ventas rápido frente a Trainingym (189–319 €/mes).',
      'Ingresos recurrentes todos los meses con un margen bruto superior al 85%.',
      'Acotando "cambios menores (2h/mes)" en contrato, el cliente se siente mimado sin desbordar horas técnicas.',
    ],
    cons: [
      'Tarda 6–9 meses en acumular el mismo efectivo inicial que un pago único alto.',
      'Requiere compromiso continuo de soporte y mantenimiento de actualizaciones Apple/Google.',
    ],
    bestFor: 'Escalado comercial en España (10 a 40+ gimnasios) creando una segunda línea de negocio muy rentable.',
  },
  {
    id: 'hibrido',
    code: 'OPCIÓN C',
    title: 'Modelo Híbrido (Licencia + Tarifa Tranquilidad)',
    subtitle: 'Entrada fuerte + cuota reducida de mantenimiento y soporte',
    setupPriceRange: '1.950 € – 2.500 €',
    monthlyPriceRange: '79 € – 99 €/mes',
    changesPolicy:
      'Incluido: servidor, copias de seguridad, actualizaciones tiendas y hasta 1h/mes de ajustes menores',
    setupAvgEur: 2200,
    monthlyAvgEur: 89,
    avgAnnualExtrasEur: 0,
    cloudCostPerClubMonthlyEur: 18,
    pros: [
      'Combina caja rápida en el alta (2.200 €) con ingresos fijos recurrentes todos los meses.',
      'Muy fácil de vender a gimnasios independientes de barrio/ciudad: 89 €/mes les parece muy asumible.',
      'Mantiene vínculo técnico continuo y evita que el cliente abandone la plataforma.',
    ],
    cons: [
      'El techo de facturación a 3 años es inferior al Plan SaaS Pro de 219 €/mes.',
      'Necesita explicar bien el valor del pago inicial frente a competidores con alta más baja.',
    ],
    bestFor: 'Primeros 5–10 gimnasios piloto mientras validamos el producto comercial en la Comunidad Valenciana.',
  },
];

export function calculateCommercialSimulation(
  modelId: CommercialModelId,
  clubsInput: number,
): CommercialSimulationResult {
  const clubs = Math.max(1, Math.min(100, Math.round(clubsInput)));
  const spec = COMMERCIAL_MODELS.find((m) => m.id === modelId) ?? COMMERCIAL_MODELS[1];

  const setupTotal = spec.setupAvgEur * clubs;
  const monthlyRecurringEur = spec.monthlyAvgEur * clubs;
  const annualExtras = spec.avgAnnualExtrasEur * clubs;

  const year1GrossEur = setupTotal + monthlyRecurringEur * 12 + annualExtras;
  const year3GrossEur = setupTotal + monthlyRecurringEur * 36 + annualExtras * 3;

  const year1CloudCostEur = spec.cloudCostPerClubMonthlyEur * 12 * clubs;
  const year3CloudCostEur = spec.cloudCostPerClubMonthlyEur * 36 * clubs;

  const year1NetEur = year1GrossEur - year1CloudCostEur;
  const year3NetEur = year3GrossEur - year3CloudCostEur;
  const grossMarginPct =
    year3GrossEur > 0 ? Math.round((year3NetEur / year3GrossEur) * 100) : 0;

  return {
    modelId: spec.id,
    clubs,
    year1GrossEur,
    year3GrossEur,
    monthlyRecurringEur,
    year1CloudCostEur,
    year1NetEur,
    year3NetEur,
    grossMarginPct,
  };
}

export function formatEurInt(amount: number): string {
  return `${Math.round(amount).toLocaleString('es-ES')} €`;
}

/**
 * Converts a local app asset URL to an inline JPEG data URL so downloaded HTML
 * files and printed PDFs render the official Benidorm logo and Toro avatars
 * reliably even offline or when opened on Javi's phone/tablet.
 */
export async function resolveImageToDataUrl(url: string): Promise<string> {
  if (typeof window === 'undefined' || !url) return url;
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        const maxSide = 1200;
        const scale = Math.min(1, maxSide / Math.max(img.naturalWidth || 1, img.naturalHeight || 1));
        canvas.width = Math.max(1, Math.round((img.naturalWidth || 800) * scale));
        canvas.height = Math.max(1, Math.round((img.naturalHeight || 800) * scale));
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(url);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.9));
      } catch {
        resolve(url);
      }
    };
    img.onerror = () => resolve(url);
    img.src = url;
  });
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface DossierExportOptions {
  simulatedClubs?: number;
  selectedModelId?: CommercialModelId;
  logoFullSrc?: string;
  logoNavbarSrc?: string;
  toroHeroSrc?: string;
  toroActionSrc?: string;
  preparedDate?: string;
}

/**
 * Generates a print-ready, multi-page corporate A4 HTML/PDF executive dossier
 * styled strictly in FitnessDreams Benidorm corporate colors (#06080D obsidian,
 * #00A8FF electric cyan, #FBBF24 gold) with the Benidorm logo and Toro avatar.
 */
export function buildExecutiveDossierHtml(options?: DossierExportOptions): string {
  const clubs = Math.max(1, Math.min(100, Math.round(options?.simulatedClubs ?? 10)));
  const dateLabel =
    options?.preparedDate ||
    new Date().toLocaleDateString('es-ES', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });

  const logoFull = escapeHtml(options?.logoFullSrc || DOSSIER_BRAND_ASSETS.logoFullUrl);
  const logoNavbar = escapeHtml(options?.logoNavbarSrc || DOSSIER_BRAND_ASSETS.logoNavbarUrl);
  const toroHero = escapeHtml(options?.toroHeroSrc || DOSSIER_BRAND_ASSETS.toroHeroUrl);
  const toroAction = escapeHtml(options?.toroActionSrc || DOSSIER_BRAND_ASSETS.toroActionUrl);

  const simPagoUnico = calculateCommercialSimulation('pago-unico', clubs);
  const simSaas = calculateCommercialSimulation('saas-mensual', clubs);
  const simHibrido = calculateCommercialSimulation('hibrido', clubs);

  const stepsHtml = STORE_LAUNCH_STEPS.map(
    (item) => `
      <div class="step-row">
        <div class="step-num">${escapeHtml(item.step)}</div>
        <div class="step-body">
          <div class="step-head">
            <span class="step-title">${escapeHtml(item.title)}</span>
            <span class="step-time">${escapeHtml(item.timing)}</span>
          </div>
          <p class="step-desc">${escapeHtml(item.detail)}</p>
        </div>
      </div>`,
  ).join('');

  const budgetRowsHtml = LAUNCH_BUDGET_ROWS.map(
    (row) => `
      <tr>
        <td><strong>${escapeHtml(row.concept)}</strong><div class="td-sub">${escapeHtml(row.notes)}</div></td>
        <td class="td-phase">${escapeHtml(row.phase)}</td>
        <td class="td-num">${escapeHtml(row.initialEur)}</td>
        <td class="td-num">${escapeHtml(row.monthlyEur)}</td>
      </tr>`,
  ).join('');

  const marketRowsHtml = SPAIN_MARKET_BENCHMARK.map(
    (row) => `
      <tr class="${row.isOurs ? 'row-ours' : ''}">
        <td><strong>${escapeHtml(row.brand)}</strong></td>
        <td class="td-num">${escapeHtml(row.monthlyPrice)}</td>
        <td class="td-num">${escapeHtml(row.setupFee)}</td>
        <td>${escapeHtml(row.whiteLabelApp)}</td>
        <td>${escapeHtml(row.weaknessOrEdge)}</td>
      </tr>`,
  ).join('');

  const modelsHtml = COMMERCIAL_MODELS.map(
    (m) => `
      <div class="model-card ${m.recommended ? 'model-card-rec' : ''}">
        <div class="model-code">${escapeHtml(m.code)}</div>
        <h3 class="model-title">${escapeHtml(m.title)}</h3>
        <p class="model-sub">${escapeHtml(m.subtitle)}</p>
        <div class="model-price-grid">
          <div>
            <span class="mini-label">ALTA / LICENCIA</span>
            <strong class="price-val">${escapeHtml(m.setupPriceRange)}</strong>
          </div>
          <div>
            <span class="mini-label">CUOTA MENSUAL</span>
            <strong class="price-val cyan">${escapeHtml(m.monthlyPriceRange)}</strong>
          </div>
        </div>
        <div class="model-policy"><strong>Cambios y soporte:</strong> ${escapeHtml(m.changesPolicy)}</div>
        <ul class="model-list">
          ${m.pros.map((p) => `<li>${escapeHtml(p)}</li>`).join('')}
        </ul>
        <div class="model-best"><strong>Ideal para:</strong> ${escapeHtml(m.bestFor)}</div>
      </div>`,
  ).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dossier Ejecutivo · FitnessDreams Benidorm (Lanzamiento Enero y Comercialización)</title>
  <style>
    @page {
      size: A4 portrait;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    html, body {
      margin: 0;
      padding: 0;
      background: #04060A;
      color: #F8FAFC;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto 14px auto;
      background: #06080D;
      position: relative;
      overflow: hidden;
      padding: 15mm 15mm 14mm 15mm;
      border: 1px solid rgba(255,255,255,0.08);
      page-break-after: always;
      break-after: page;
    }
    .page:last-child {
      page-break-after: auto;
      break-after: auto;
      margin-bottom: 0;
    }
    .top-glow {
      position: absolute;
      top: -90px;
      right: -80px;
      width: 340px;
      height: 340px;
      border-radius: 50%;
      background: radial-gradient(circle, rgba(0,168,255,0.22) 0%, rgba(0,168,255,0) 70%);
      pointer-events: none;
    }
    .page-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding-bottom: 10px;
      margin-bottom: 16px;
      border-bottom: 1px solid rgba(255,255,255,0.12);
    }
    .header-logo {
      height: 34px;
      width: auto;
      object-fit: contain;
      border-radius: 6px;
    }
    .header-meta {
      text-align: right;
      font-size: 9px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: #94A3B8;
    }
    .header-meta strong {
      display: block;
      color: #00A8FF;
      font-size: 10px;
      margin-bottom: 2px;
    }
    .cover-wrap {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      min-height: 266mm;
    }
    .cover-logo-box {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      border-bottom: 1px solid rgba(255,255,255,0.1);
      padding-bottom: 16px;
    }
    .cover-logo-img {
      width: 225px;
      height: auto;
      border-radius: 10px;
      border: 1px solid rgba(0,168,255,0.28);
    }
    .cover-doc-meta {
      text-align: right;
      font-size: 10px;
      color: #94A3B8;
      line-height: 1.6;
    }
    .cover-doc-meta strong {
      color: #F8FAFC;
      display: block;
      font-size: 11px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
    }
    .cover-hero {
      display: grid;
      grid-template-columns: 1.2fr 0.85fr;
      gap: 20px;
      align-items: center;
      margin: 20px 0;
    }
    .eyebrow {
      font-size: 10px;
      font-weight: 700;
      letter-spacing: 0.18em;
      text-transform: uppercase;
      color: #00A8FF;
      margin-bottom: 10px;
    }
    .cover-title {
      font-size: 32px;
      line-height: 1.06;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0 0 14px 0;
      color: #FFFFFF;
    }
    .cover-title span {
      color: #00A8FF;
    }
    .cover-lead {
      font-size: 12.5px;
      line-height: 1.6;
      color: #CBD5E1;
      margin: 0 0 18px 0;
    }
    .cover-avatar-frame {
      position: relative;
      border-radius: 16px;
      overflow: hidden;
      border: 1px solid rgba(0,168,255,0.4);
      background: #0D121B;
    }
    .cover-avatar-img {
      width: 100%;
      height: 295px;
      object-fit: cover;
      object-position: center top;
      display: block;
    }
    .cover-avatar-caption {
      padding: 10px 12px;
      background: linear-gradient(180deg, rgba(6,8,13,0.75) 0%, #06080D 100%);
      border-top: 1px solid rgba(255,255,255,0.1);
      font-size: 10px;
      color: #CBD5E1;
    }
    .cover-avatar-caption strong {
      display: block;
      color: #FFFFFF;
      font-size: 11px;
      letter-spacing: 0.06em;
      text-transform: uppercase;
    }
    .kpi-strip {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-top: 10px;
    }
    .kpi-box {
      background: #0D121B;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px;
      padding: 12px;
    }
    .kpi-box.gold {
      border-color: rgba(251,191,36,0.45);
    }
    .kpi-label {
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.12em;
      color: #94A3B8;
      display: block;
      margin-bottom: 5px;
    }
    .kpi-val {
      font-size: 18px;
      font-weight: 800;
      color: #FFFFFF;
      font-variant-numeric: tabular-nums;
      display: block;
    }
    .kpi-val.cyan { color: #00A8FF; }
    .kpi-val.gold { color: #FBBF24; }
    .kpi-note {
      font-size: 9px;
      color: #94A3B8;
      margin-top: 3px;
      display: block;
    }
    .cover-index {
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 10px;
      border-top: 1px solid rgba(255,255,255,0.1);
      padding-top: 14px;
    }
    .idx-item {
      display: flex;
      gap: 10px;
      align-items: flex-start;
      background: #0A0F18;
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 8px;
      padding: 10px 12px;
    }
    .idx-num {
      font-size: 14px;
      font-weight: 800;
      color: #00A8FF;
      font-variant-numeric: tabular-nums;
    }
    .idx-title {
      font-size: 11px;
      font-weight: 700;
      color: #FFFFFF;
      margin: 0 0 2px 0;
    }
    .idx-sub {
      font-size: 9.5px;
      color: #94A3B8;
      margin: 0;
    }
    .sec-kicker {
      font-size: 9.5px;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: #00A8FF;
      font-weight: 700;
      margin-bottom: 4px;
    }
    .sec-title {
      font-size: 21px;
      font-weight: 800;
      letter-spacing: -0.02em;
      margin: 0 0 8px 0;
      color: #FFFFFF;
    }
    .sec-lead {
      font-size: 11px;
      line-height: 1.55;
      color: #CBD5E1;
      margin: 0 0 14px 0;
    }
    .two-col {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 12px;
      margin-bottom: 14px;
    }
    .panel {
      background: #0D121B;
      border: 1px solid rgba(255,255,255,0.1);
      border-radius: 10px;
      padding: 13px;
    }
    .panel.accent {
      border-color: rgba(0,168,255,0.42);
      background: linear-gradient(180deg, rgba(0,168,255,0.09) 0%, #0D121B 100%);
    }
    .panel.gold-accent {
      border-color: rgba(251,191,36,0.42);
      background: linear-gradient(180deg, rgba(251,191,36,0.08) 0%, #0D121B 100%);
    }
    .panel-tag {
      font-size: 9px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.14em;
      color: #00A8FF;
      margin-bottom: 4px;
    }
    .panel.gold-accent .panel-tag {
      color: #FBBF24;
    }
    .panel h3 {
      margin: 0 0 6px 0;
      font-size: 13.5px;
      color: #FFFFFF;
    }
    .panel p, .panel li {
      font-size: 10.2px;
      line-height: 1.5;
      color: #CBD5E1;
      margin: 0;
    }
    .panel ul {
      margin: 6px 0 0 0;
      padding-left: 15px;
    }
    .panel li {
      margin-bottom: 4px;
    }
    .step-row {
      display: flex;
      gap: 11px;
      padding: 9px 11px;
      background: #0D121B;
      border: 1px solid rgba(255,255,255,0.09);
      border-radius: 8px;
      margin-bottom: 7px;
    }
    .step-num {
      font-size: 14px;
      font-weight: 800;
      color: #00A8FF;
      min-width: 24px;
      font-variant-numeric: tabular-nums;
    }
    .step-body {
      flex: 1;
    }
    .step-head {
      display: flex;
      justify-content: space-between;
      gap: 8px;
      align-items: baseline;
      margin-bottom: 3px;
    }
    .step-title {
      font-size: 11px;
      font-weight: 700;
      color: #FFFFFF;
    }
    .step-time {
      font-size: 9.5px;
      font-weight: 700;
      color: #FBBF24;
      white-space: nowrap;
    }
    .step-desc {
      margin: 0;
      font-size: 9.8px;
      line-height: 1.45;
      color: #CBD5E1;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 12px;
      font-size: 9.8px;
    }
    th {
      text-align: left;
      padding: 8px 9px;
      background: #0D1522;
      color: #94A3B8;
      font-size: 8.5px;
      letter-spacing: 0.12em;
      text-transform: uppercase;
      border-bottom: 1px solid rgba(255,255,255,0.16);
    }
    td {
      padding: 8px 9px;
      border-bottom: 1px solid rgba(255,255,255,0.08);
      color: #E2E8F0;
      vertical-align: top;
      line-height: 1.4;
    }
    .td-sub {
      font-size: 8.8px;
      color: #94A3B8;
      margin-top: 2px;
    }
    .td-phase {
      color: #00A8FF;
      font-weight: 600;
      white-space: nowrap;
    }
    .td-num {
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      white-space: nowrap;
      color: #FFFFFF;
    }
    tr.row-ours td {
      background: rgba(0,168,255,0.12);
      border-top: 1px solid rgba(0,168,255,0.45);
      border-bottom: 1px solid rgba(0,168,255,0.45);
      color: #FFFFFF;
    }
    .models-grid {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }
    .model-card {
      background: #0D121B;
      border: 1px solid rgba(255,255,255,0.12);
      border-radius: 10px;
      padding: 12px;
      display: flex;
      flex-direction: column;
    }
    .model-card-rec {
      border-color: rgba(0,168,255,0.58);
      background: linear-gradient(180deg, rgba(0,168,255,0.12) 0%, #0D121B 100%);
    }
    .model-code {
      font-size: 8.5px;
      font-weight: 800;
      letter-spacing: 0.14em;
      color: #00A8FF;
      margin-bottom: 4px;
    }
    .model-card-rec .model-code {
      color: #FBBF24;
    }
    .model-title {
      font-size: 12.5px;
      font-weight: 800;
      margin: 0 0 4px 0;
      color: #FFFFFF;
    }
    .model-sub {
      font-size: 9.2px;
      color: #94A3B8;
      margin: 0 0 10px 0;
      line-height: 1.35;
    }
    .model-price-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 6px;
      padding: 8px;
      background: rgba(6,8,13,0.7);
      border: 1px solid rgba(255,255,255,0.08);
      border-radius: 7px;
      margin-bottom: 8px;
    }
    .mini-label {
      display: block;
      font-size: 7.5px;
      letter-spacing: 0.1em;
      color: #94A3B8;
      margin-bottom: 2px;
    }
    .price-val {
      font-size: 11px;
      color: #FFFFFF;
      font-variant-numeric: tabular-nums;
    }
    .price-val.cyan { color: #00A8FF; }
    .model-policy {
      font-size: 9px;
      line-height: 1.4;
      color: #E2E8F0;
      margin-bottom: 8px;
      padding-bottom: 8px;
      border-bottom: 1px solid rgba(255,255,255,0.08);
    }
    .model-list {
      margin: 0 0 8px 0;
      padding-left: 14px;
      font-size: 9px;
      line-height: 1.4;
      color: #CBD5E1;
      flex: 1;
    }
    .model-list li {
      margin-bottom: 4px;
    }
    .model-best {
      font-size: 8.8px;
      color: #94A3B8;
      border-top: 1px solid rgba(255,255,255,0.08);
      padding-top: 7px;
    }
    .closing-banner {
      display: grid;
      grid-template-columns: 110px 1fr;
      gap: 14px;
      align-items: center;
      background: linear-gradient(135deg, #0D1625 0%, #0A0F19 100%);
      border: 1px solid rgba(0,168,255,0.4);
      border-radius: 12px;
      padding: 13px;
      margin-top: 10px;
    }
    .closing-avatar {
      width: 110px;
      height: 110px;
      border-radius: 10px;
      object-fit: cover;
      border: 1px solid rgba(255,255,255,0.16);
    }
    .page-footer {
      position: absolute;
      left: 15mm;
      right: 15mm;
      bottom: 8mm;
      display: flex;
      justify-content: space-between;
      font-size: 8.5px;
      color: #64748B;
      border-top: 1px solid rgba(255,255,255,0.08);
      padding-top: 6px;
    }
    @media print {
      body { background: #06080D; }
      .page {
        margin: 0;
        border: none;
        width: 210mm;
        height: 297mm;
      }
    }
  </style>
</head>
<body>
  <!-- PÁGINA 1: PORTADA CORPORATIVA -->
  <section class="page">
    <div class="top-glow"></div>
    <div class="cover-wrap">
      <div>
        <div class="cover-logo-box">
          <img src="${logoFull}" alt="FitnessDreams Benidorm" class="cover-logo-img" />
          <div class="cover-doc-meta">
            <strong>Dossier Ejecutivo de Dirección</strong>
            Preparado para: Javi y Dirección · FitnessDreams Benidorm<br/>
            Fecha: ${escapeHtml(dateLabel)}<br/>
            Objetivo: Apertura Real Enero + Estrategia Comercial B2B
          </div>
        </div>

        <div class="cover-hero">
          <div>
            <div class="eyebrow">FITNESSDREAMS BENIDORM · PLAN DE DESPLIEGUE 2026</div>
            <h1 class="cover-title">
              Operativos en <span>Enero</span> y listos para <span>vender a otros clubes</span>.
            </h1>
            <p class="cover-lead">
              Hoja de ruta completa para lanzar nuestra plataforma propia en la apertura del gimnasio sin fricciones, decidir el momento óptimo para publicar en Google Play y App Store, y transformar la suite en una línea de negocio marca blanca altamente rentable en España.
            </p>
            <div class="panel accent">
              <div class="panel-tag">VEREDICTO EJECUTIVO</div>
              <h3>Abrir en Enero con PWA + Dominio Propio; subir a Tiendas en Febrero</h3>
              <p>
                Abrimos el 1 de enero al 100% sin depender de los plazos de aprobación de Apple/Google. Con el club ya rodando, publicamos la App de Socios en Google Play y App Store en febrero para sumar prestigio y notificaciones push nativas.
              </p>
            </div>
          </div>

          <div class="cover-avatar-frame">
            <img src="${toroHero}" alt="Toro FitnessDreams Benidorm" class="cover-avatar-img" />
            <div class="cover-avatar-caption">
              <strong>Identidad Propia FitnessDreams</strong>
              Marca, avatar, control de accesos QR, TPV, coaches y app de socios en una sola suite.
            </div>
          </div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box">
            <span class="kpi-label">Inversión Software</span>
            <span class="kpi-val cyan">~127 €</span>
            <span class="kpi-note">Dominio + Google Play + Apple Año 1</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-label">Coste Fijo Mensual</span>
            <span class="kpi-val">25 – 45 €</span>
            <span class="kpi-note">Nube real hasta 500–600 socios</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-label">Ahorro Anual Club</span>
            <span class="kpi-val cyan">~2.800 €/año</span>
            <span class="kpi-note">Vs Trainingym / Virtuagym Pro</span>
          </div>
          <div class="kpi-box gold">
            <span class="kpi-label">Potencial 10 Clubes</span>
            <span class="kpi-val gold">${escapeHtml(formatEurInt(simSaas.year1GrossEur))}</span>
            <span class="kpi-note">Facturación Año 1 (Modelo SaaS)</span>
          </div>
        </div>
      </div>

      <div class="cover-index">
        <div class="idx-item">
          <div class="idx-num">01</div>
          <div>
            <p class="idx-title">Google Play &amp; App Store: Estrategia y Pasos</p>
            <p class="idx-sub">Por qué abrir con PWA en enero y hoja de ruta paso a paso para tiendas.</p>
          </div>
        </div>
        <div class="idx-item">
          <div class="idx-num">02</div>
          <div>
            <p class="idx-title">Presupuesto Real de Apertura (Enero)</p>
            <p class="idx-sub">Desglose exacto de software, nube, tiendas y hardware opcional de puertas.</p>
          </div>
        </div>
        <div class="idx-item">
          <div class="idx-num">03</div>
          <div>
            <p class="idx-title">Estudio de Mercado en España (2025–2026)</p>
            <p class="idx-sub">Precios reales de Trainingym, Virtuagym, TIMP y Resawod vs nuestra suite.</p>
          </div>
        </div>
        <div class="idx-item">
          <div class="idx-num">04</div>
          <div>
            <p class="idx-title">Comercialización a Otros Gimnasios</p>
            <p class="idx-sub">Pago único vs cuota mensual vs híbrido, costes de adaptación y proyección a 3 años.</p>
          </div>
        </div>
      </div>
    </div>
    <div class="page-footer">
      <span>FITNESSDREAMS BENIDORM · DOCUMENTO CONFIDENCIAL DE DIRECCIÓN</span>
      <span>PÁGINA 1 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 2: GOOGLE PLAY, APP STORE Y PRESUPUESTO ENERO -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta">
        <strong>01 · LANZAMIENTO REAL Y TIENDAS</strong>
        APERTURA ENERO 2026 · INVERSIÓN EXACTA
      </div>
    </div>

    <div class="sec-kicker">BLOQUE 01 · DECISIÓN ESTRATÉGICA</div>
    <h2 class="sec-title">¿Debemos subir la app a Google Play y App Store?</h2>
    <p class="sec-lead">
      Sí, pero en el orden inteligente. Intentar pasar la revisión de Apple y Google antes de abrir en enero añade burocracia innecesaria justo cuando más cambios rápidos vamos a hacer con los primeros socios.
    </p>

    <div class="two-col">
      <div class="panel accent">
        <div class="panel-tag">FASE 1 · ENERO (DÍA 1 DE APERTURA)</div>
        <h3>100% Operativos con PWA + Dominio Propio</h3>
        <ul>
          <li>Cero espera de revisiones: cualquier mejora o tarifa se actualiza al instante para todos los socios.</li>
          <li>El socio escanea el QR de recepción y guarda el icono oficial con el toro en su pantalla de inicio (Android e iPhone).</li>
          <li>Control de accesos entrada/salida, TPV, facturas, aforo en vivo y apps de coaches funcionando desde el minuto uno.</li>
        </ul>
      </div>
      <div class="panel gold-accent">
        <div class="panel-tag">FASE 2 · FEBRERO–MARZO (CONSOLIDACIÓN)</div>
        <h3>Publicar SOLO la App de Socios en Tiendas</h3>
        <ul>
          <li>Aporta máximo prestigio: el socio busca "FitnessDreams Benidorm" en App Store o Google Play.</li>
          <li>Mejora las notificaciones push en iPhone (avisos de clases, retos y renovación de cuota).</li>
          <li>Dirección, TPV, Lector QR y Coaches siguen en web privada (no necesitan pasar por tiendas públicas).</li>
        </ul>
      </div>
    </div>

    <div class="sec-kicker" style="margin-top:8px;">PASOS EXACTOS PARA PUBLICAR EN GOOGLE PLAY Y APP STORE</div>
    ${stepsHtml}

    <div class="sec-kicker" style="margin-top:12px;">BLOQUE 02 · INVERSIÓN REAL PARA FITNESSDREAMS BENIDORM</div>
    <table>
      <thead>
        <tr>
          <th style="width:45%;">Concepto</th>
          <th style="width:19%;">Fase</th>
          <th style="width:18%;">Inversión Inicial</th>
          <th style="width:18%;">Coste Mensual</th>
        </tr>
      </thead>
      <tbody>
        ${budgetRowsHtml}
      </tbody>
    </table>

    <div class="two-col" style="margin-bottom:0;">
      <div class="panel">
        <div class="panel-tag">TOTAL SOFTWARE + TIENDAS (SIN HARDWARE)</div>
        <h3>~127 € inicial · 25 – 45 €/mes</h3>
        <p>Frente a ~240 €/mes de un proveedor externo, el gimnasio ahorra más de 2.400 € cada año manteniendo el 100% de la propiedad.</p>
      </div>
      <div class="panel">
        <div class="panel-tag">TOTAL CON LECTORES FIJOS DE PUERTA (OPCIONAL)</div>
        <h3>~580 – 1.030 € inicial · 25 – 45 €/mes</h3>
        <p>Se puede abrir en enero usando el lector Tera portátil y montar los lectores fijos con relé 12V en cuanto llegue el torno/puerta definitivo.</p>
      </div>
    </div>

    <div class="page-footer">
      <span>FITNESSDREAMS BENIDORM · PLAN DE LANZAMIENTO ENERO</span>
      <span>PÁGINA 2 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 3: ESTUDIO DE MERCADO EN ESPAÑA -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta">
        <strong>02 · ESTUDIO DE MERCADO ESPAÑA</strong>
        BENCHMARK COMPETITIVO 2025–2026
      </div>
    </div>

    <div class="sec-kicker">BLOQUE 03 · OPORTUNIDAD EN EL SECTOR FITNESS ESPAÑOL</div>
    <h2 class="sec-title">Comparativa real frente a las plataformas líderes en España</h2>
    <p class="sec-lead">
      En España operan más de 4.700 gimnasios y centros deportivos, la gran mayoría clubes independientes (150 a 1.000 socios) que pagan cuotas elevadas por software genérico o trabajan con herramientas fragmentadas (una app para reservas, otra para el torno, un Excel para caja y nada de identidad visual propia).
    </p>

    <table>
      <thead>
        <tr>
          <th style="width:18%;">Plataforma</th>
          <th style="width:15%;">Cuota Mensual</th>
          <th style="width:13%;">Alta / Setup</th>
          <th style="width:18%;">App Marca Blanca</th>
          <th style="width:36%;">Posición frente a nuestra suite</th>
        </tr>
      </thead>
      <tbody>
        ${marketRowsHtml}
      </tbody>
    </table>

    <div class="two-col">
      <div class="panel accent">
        <div class="panel-tag">NUESTRA VENTAJA INJUSTA</div>
        <h3>Una suite pensada desde dentro de un gimnasio real</h3>
        <ul>
          <li><strong>Todo en un único ecosistema:</strong> App Socio, Pase QR dinámico, Retos Gym Bro, Mapa de Salas, Apps independientes por disciplina/coach, Dirección, TPV con Cierre Z y Facturas, Taquillas y Estudio de Cartelería.</li>
          <li><strong>Identidad que enamora:</strong> Avatar propio del club + colores corporativos + experiencia visual muy superior a las plantillas rígidas del mercado.</li>
          <li><strong>Control real de aforo y horas críticas:</strong> Entrada + Salida con el mismo QR para ajustar turnos de personal con datos reales.</li>
        </ul>
      </div>

      <div class="panel">
        <div class="panel-tag">¿QUÉ NOS SUPONE ADAPTARLA A OTRO GIMNASIO?</div>
        <h3>Coste real de replicación y margen</h3>
        <ul>
          <li><strong>1. Productización única (1 sola vez):</strong> Parametrizar colores, logo, avatar, tarifas, salas y contrato RGPD. Esfuerzo único de 2–3 semanas (0 € si lo hacemos internamente; ~2.000 € si se externaliza).</li>
          <li><strong>2. Alta de cada nuevo gimnasio:</strong> 1–2 días de trabajo para crear su instancia aislada en Firebase + Vercel, cargar su marca/avatar, tarifas y clases.</li>
          <li><strong>3. Coste mensual en la nube por cliente:</strong> Entre <strong>10 € y 25 €/mes</strong>. Vendiéndolo a 139–219 €/mes, el <strong>margen bruto supera el 85%</strong>.</li>
        </ul>
      </div>
    </div>

    <div class="panel gold-accent" style="margin-top:6px;">
      <div class="panel-tag">ESTRATEGIA DE VALIDACIÓN COMERCIAL</div>
      <h3>FitnessDreams Benidorm como escaparate real (Caso de Éxito Nº 1)</h3>
      <p>
        Entre enero y marzo perfeccionamos la plataforma con nuestros propios socios en Benidorm. A partir de abril ya no vendemos "una promesa": invitamos a otros dueños de gimnasios de Alicante, Valencia y toda España a ver el club funcionando en vivo (puerta abriendo con QR, TPV imprimiendo tickets, mapa interactivo y socios compitiendo en retos). Esa demostración en vivo cierra ventas mucho más rápido que cualquier comercial tradicional.
      </p>
    </div>

    <div class="page-footer">
      <span>FITNESSDREAMS BENIDORM · ESTUDIO DE MERCADO ESPAÑA</span>
      <span>PÁGINA 3 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 4: MODELOS DE VENTA Y PROYECCIÓN FINANCIERA -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta">
        <strong>03 · MODELOS DE VENTA Y RENTABILIDAD</strong>
        PROYECCIÓN PARA ${clubs} GIMNASIOS CLIENTES
      </div>
    </div>

    <div class="sec-kicker">BLOQUE 04 · CÓMO VENDERLA Y A QUÉ PRECIO</div>
    <h2 class="sec-title">Comparativa de los 3 modelos de comercialización</h2>
    <p class="sec-lead">
      Podemos ofrecer dos caminos principales al comprador — pago único sin cuota mensual o suscripción mensual con cambios menores incluidos — más una vía híbrida muy efectiva para gimnasios de ciudad.
    </p>

    <div class="models-grid">
      ${modelsHtml}
    </div>

    <div class="sec-kicker">SIMULACIÓN FINANCIERA COMPARADA · ESCENARIO CON ${clubs} GIMNASIOS CLIENTES</div>
    <table>
      <thead>
        <tr>
          <th style="width:30%;">Modelo Comercial</th>
          <th style="width:17%;">Ingreso Recurrente / Mes</th>
          <th style="width:17%;">Facturación Año 1</th>
          <th style="width:18%;">Acumulado 3 Años</th>
          <th style="width:18%;">Beneficio Neto 3 Años</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Opción A · Pago Único</strong><div class="td-sub">Media 5.200 € + 480 €/año cambios</div></td>
          <td class="td-num">0 €/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(simPagoUnico.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simPagoUnico.year3GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simPagoUnico.year3NetEur))}</td>
        </tr>
        <tr class="row-ours">
          <td><strong>Opción B · SaaS Pro (Recomendada)</strong><div class="td-sub">Alta 790 € + 219 €/mes · cambios &lt;2h/mes</div></td>
          <td class="td-num">${escapeHtml(formatEurInt(simSaas.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(simSaas.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simSaas.year3GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simSaas.year3NetEur))} (${simSaas.grossMarginPct}%)</td>
        </tr>
        <tr>
          <td><strong>Opción C · Híbrido Tranquilidad</strong><div class="td-sub">Licencia 2.200 € + 89 €/mes mantenimiento</div></td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.year3GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.year3NetEur))} (${simHibrido.grossMarginPct}%)</td>
        </tr>
      </tbody>
    </table>

    <div class="closing-banner">
      <img src="${toroAction}" alt="Toro FitnessDreams" class="closing-avatar" />
      <div>
        <div class="panel-tag">RECOMENDACIÓN FINAL PARA JAVI · PRÓXIMOS 3 PASOS</div>
        <h3 style="margin:0 0 6px 0;font-size:13.5px;color:#FFFFFF;">
          1) Cerrar dominio + Vercel/Firebase en diciembre · 2) Abrir al 100% en enero · 3) Tiendas en febrero y ventas B2B en abril
        </h3>
        <p style="margin:0;font-size:10px;line-height:1.5;color:#CBD5E1;">
          Para comercializar a terceros recomendamos liderar con la <strong style="color:#00A8FF;">Opción B (SaaS 139–219 €/mes + 590–990 € alta)</strong> porque genera ingresos recurrentes predecibles, mantiene más de un 85% de margen y supera en valor por euro a Trainingym y Virtuagym. Si un club exige "sin cuotas", se le ofrece la <strong style="color:#FBBF24;">Opción A desde 4.500–6.500 €</strong> con tarifa de cambios de 65 €/hora por contrato.
        </p>
      </div>
    </div>

    <div class="page-footer">
      <span>FITNESSDREAMS BENIDORM · AV. ALFONSO PUCHADES 25 · BENIDORM</span>
      <span>PÁGINA 4 / 4</span>
    </div>
  </section>
</body>
</html>`;
}
