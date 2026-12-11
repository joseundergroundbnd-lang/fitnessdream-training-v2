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
export type DossierAudienceMode = 'interno' | 'comercial';

export interface LaunchBudgetRow {
  concept: string;
  phase: 'Enero (Apertura)' | 'Febrero (Tiendas)' | 'Opcional Hardware';
  initialEur: string;
  monthlyEur: string;
  notes: string;
}

export interface ReliabilityScalingTier {
  membersRange: string;
  stageLabel: string;
  vercelPlan: string;
  firebaseEstimate: string;
  totalMonthlyRange: string;
  capacitySummary: string;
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
  toroOficinistaUrl: TORO_OFICINISTA_AVATAR,
  toroActionUrl: TORO_MANCUERNAS_AVATAR,
  toroJiujitsuUrl: TORO_JIUJITSU_AVATAR,
  toroBoxeoUrl: TORO_BOXEO_AVATAR,
  toroClubUrl: BULL_AVATAR_URL,
};

export const STORE_LAUNCH_STEPS = [
  {
    step: '01',
    title: 'Cuenta Google Play Console (Organización)',
    timing: 'Semana 1 de Febrero · 23 € pago único ($25)',
    detail:
      'Registrar la cuenta a nombre de la sociedad/autónomo con número D-U-N-S gratuito. Las cuentas de organización evitan el requisito de 12–20 testers cerrados durante 14 días.',
  },
  {
    step: '02',
    title: 'Cuenta Apple Developer Program',
    timing: 'Semana 1–2 de Febrero · 92 €/año ($99/año)',
    detail:
      'Alta corporativa con CIF y número D-U-N-S (verificación telefónica de Apple en 5–10 días). Permite publicar la App de Socios con nuestro nombre oficial en el App Store.',
  },
  {
    step: '03',
    title: 'Empaquetado nativo con Capacitor (mismo código)',
    timing: 'Semana 2 de Febrero · 2–3 días técnicos',
    detail:
      'Envolvemos nuestra app React/Vite actual con Capacitor para generar Android (.aab) e iOS (Xcode/Codemagic), manteniendo un único código fuente para Web, Android e iPhone.',
  },
  {
    step: '04',
    title: 'Requisitos obligatorios de Apple y Google',
    timing: 'Semana 3 de Febrero · Revisión legal y gráfica',
    detail:
      'URL pública de Política de Privacidad (RGPD), botón de borrado de cuenta de socio dentro de la app, capturas de pantalla oficiales y usuario demo para los revisores.',
  },
  {
    step: '05',
    title: 'Publicación en tiendas y operación híbrida',
    timing: 'Finales de Febrero · Aprobación en 2–7 días',
    detail:
      'Solo subimos la App de Socios a tiendas públicas. Dirección, TPV, Lector QR y Coaches siguen operando en web/PWA privada con acceso instantáneo y cero esperas de revisión.',
  },
];

export const LAUNCH_BUDGET_ROWS: LaunchBudgetRow[] = [
  {
    concept: 'Dominio propio (.es / .com) + Certificado SSL',
    phase: 'Enero (Apertura)',
    initialEur: '12 €',
    monthlyEur: '1 €/mes',
    notes: 'Ej. app.fitnessdreamsbenidorm.es · URL profesional y segura desde el día 1',
  },
  {
    concept: 'Hosting comercial de alta velocidad (Vercel Pro)',
    phase: 'Enero (Apertura)',
    initialEur: '0 €',
    monthlyEur: '19 €/mes',
    notes: 'Plan comercial oficial con CDN global, 99,99% disponibilidad y despliegues sin cortes',
  },
  {
    concept: 'Base de datos y accesos en tiempo real (Firebase Blaze)',
    phase: 'Enero (Apertura)',
    initialEur: '0 €',
    monthlyEur: '5 – 25 €/mes',
    notes: 'Escalado automático de Google Cloud (pago por uso real; cubre 300–600 socios con holgura)',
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
    notes: 'Plan gratuito de 500 min/mes suficiente para generar y subir versiones de iPhone',
  },
  {
    concept: 'Hardware fijo Entrada + Salida (2 lectores QR + relés 12V)',
    phase: 'Opcional Hardware',
    initialEur: '450 – 900 €',
    monthlyEur: '0 €/mes',
    notes: 'Lectores fijos Wiegand/USB + relé contacto seco para abrir torno o puerta eléctrica',
  },
];

export const RELIABILITY_SCALING_TIERS: ReliabilityScalingTier[] = [
  {
    membersRange: 'Hasta 350 socios',
    stageLabel: 'Apertura Enero (Arranque)',
    vercelPlan: 'Vercel Pro (19 €/mes)',
    firebaseEstimate: '5 – 15 €/mes',
    totalMonthlyRange: '25 – 35 €/mes',
    capacitySummary: 'Sobrado para 500+ accesos QR diarios, TPV, facturas, reservas y chat.',
  },
  {
    membersRange: '350 – 1.000 socios',
    stageLabel: 'Club Consolidado',
    vercelPlan: 'Vercel Pro (19 €/mes)',
    firebaseEstimate: '20 – 45 €/mes',
    totalMonthlyRange: '40 – 65 €/mes',
    capacitySummary: 'Picos simultáneos en horas punta (18:00–21:00) sin ralentizaciones ni colas.',
  },
  {
    membersRange: '1.000 – 3.000 socios',
    stageLabel: 'Gran Volumen / Multi-sala',
    vercelPlan: 'Vercel Pro (19 €/mes)',
    firebaseEstimate: '55 – 110 €/mes',
    totalMonthlyRange: '75 – 130 €/mes',
    capacitySummary: 'Auto-escalado transparente de Google Cloud sin cambiar código ni servidores.',
  },
];

export const RELIABILITY_GUARANTEES = [
  {
    code: '01',
    title: 'Escalado automático Google Cloud (sin caídas en horas punta)',
    detail:
      'Con Firebase en plan Blaze y Vercel Pro, la infraestructura crece automáticamente si entran 200 o 2.000 socios a la vez. No dependemos de un servidor pequeño que se sature.',
  },
  {
    code: '02',
    title: 'Torno y lector QR preparados ante microcortes de Wi-Fi',
    detail:
      'El Kiosco Lector mantiene una caché local sincronizada de socios y permisos para seguir validando accesos al instante (<15 ms) incluso si el internet del local parpadea.',
  },
  {
    code: '03',
    title: 'Alertas de presupuesto y reglas de seguridad blindadas',
    detail:
      'Configuramos avisos automáticos de gasto en Google Cloud (25 €, 50 €, 100 €) y reglas estrictas en base de datos para evitar lecturas abusivas o sustos en factura.',
  },
  {
    code: '04',
    title: 'Copias de seguridad diarias y cero cortes al actualizar',
    detail:
      'Exportación automática de datos de socios, cuotas y contabilidad TPV + despliegues instantáneos sin interrumpir a nadie mientras entrena o pasa por recepción.',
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
      'Sin TPV completo con Cierre Z legal, mapa interactivo del club ni avatar corporativo propio.',
  },
  {
    brand: 'Virtuagym',
    monthlyPrice: '180 – 350+ €/mes',
    setupFee: 'Bajo presupuesto',
    whiteLabelApp: 'Sí (paquete PRO+)',
    posAndAccess: 'Modular (suma por extra)',
    weaknessOrEdge:
      'Tarifación por módulos que dispara la factura mensual al añadir marca propia, tornos y gestión integral.',
  },
  {
    brand: 'TIMP',
    monthlyPrice: '85 – 250 €/mes',
    setupFee: '0 € (perm. 3 meses)',
    whiteLabelApp: 'Básica / limitada',
    posAndAccess: 'Básico (sin TPV avanzado)',
    weaknessOrEdge:
      'Pensado para centros pequeños; se queda corto en control de accesos, aforo en vivo y gamificación.',
  },
  {
    brand: 'Resawod',
    monthlyPrice: '72 – 115 €/mes',
    setupFee: '0 €',
    whiteLabelApp: 'No (app genérica)',
    posAndAccess: 'Enfocado a boxes CrossFit',
    weaknessOrEdge:
      'App compartida sin marca blanca propia en Google Play ni App Store.',
  },
  {
    brand: 'Suite FitnessDreams OS',
    monthlyPrice: '139 – 219 €/mes',
    setupFee: '590 – 990 €',
    whiteLabelApp: 'Sí · 100% Tu Marca + Avatar',
    posAndAccess: 'Todo incluido: 6 Apps, TPV Cierre Z, Facturas A4, QR y Aforo',
    weaknessOrEdge:
      'Todo-en-uno real: Dirección/TPV + App Socios + Coaches Sala + Jiu-Jitsu + Boxeo + Kiosco Lector QR + Cartelería.',
    isOurs: true,
  },
];

export const COMMERCIAL_MODELS: CommercialModelSpec[] = [
  {
    id: 'pago-unico',
    code: 'OPCIÓN A',
    title: 'Licencia Pago Único (Sin cuota mensual)',
    subtitle: 'Propiedad llave en mano + cambios bajo demanda',
    setupPriceRange: '3.500 € – 6.900 €',
    monthlyPriceRange: '0 €/mes',
    changesPolicy: '65 €/hora · Cambios menores 75 € · Actualización anual tiendas 300 €',
    setupAvgEur: 5200,
    monthlyAvgEur: 0,
    avgAnnualExtrasEur: 480,
    cloudCostPerClubMonthlyEur: 0,
    pros: [
      'Propiedad de licencia sin cuotas mensuales recurrentes.',
      'Infraestructura en la nube a nombre y control directo del club.',
      'Soporte técnico y ampliaciones a medida bajo tarifa transparente (65 €/hora o bonos cerrados).',
    ],
    cons: [
      'Ingresos no recurrentes para el distribuidor: depende de nuevas ventas cada mes.',
      'Requiere presupuestar cada ajuste visual o actualización futura.',
    ],
    bestFor: 'Clubes consolidados que prefieren una inversión única sin cuota mensual.',
  },
  {
    id: 'saas-mensual',
    code: 'OPCIÓN B · RECOMENDADA',
    title: 'Suscripción Mensual Todo Incluido (Con tu Marca)',
    subtitle: 'Alta de personalización + cuota mensual fija sin sorpresas',
    recommended: true,
    setupPriceRange: '590 € – 990 €',
    monthlyPriceRange: '139 € – 219 €/mes',
    changesPolicy:
      'Incluido: servidores nube, soporte, actualizaciones iOS/Android y hasta 2h/mes de ajustes menores sin coste',
    setupAvgEur: 790,
    monthlyAvgEur: 219,
    avgAnnualExtrasEur: 0,
    cloudCostPerClubMonthlyEur: 18,
    pros: [
      'Plan Club 139 €/mes (hasta 300 socios) · Plan Pro 219 €/mes (hasta 800 socios + Google Play y App Store + TPV + Aforo).',
      '100% personalizado con tu logotipo, colores corporativos y avatar propio.',
      'Servidores, copias de seguridad, actualizaciones y hasta 2 h/mes de cambios estéticos/tarifas incluidos.',
    ],
    cons: [
      'El cliente paga una cuota fija mensual mientras utiliza el servicio.',
    ],
    bestFor: 'Gimnasios que buscan máxima tecnología, tranquilidad técnica y cero gastos imprevistos.',
  },
  {
    id: 'hibrido',
    code: 'OPCIÓN C',
    title: 'Modelo Híbrido (Licencia + Tarifa Tranquilidad)',
    subtitle: 'Inversión inicial + cuota mensual reducida de mantenimiento',
    setupPriceRange: '1.950 € – 2.500 €',
    monthlyPriceRange: '79 € – 99 €/mes',
    changesPolicy:
      'Incluido: alojamiento nube, copias de seguridad, actualizaciones tiendas y hasta 1h/mes de ajustes menores',
    setupAvgEur: 2200,
    monthlyAvgEur: 89,
    avgAnnualExtrasEur: 0,
    cloudCostPerClubMonthlyEur: 18,
    pros: [
      'Despliegue llave en mano con una cuota mensual muy reducida y asumible.',
      'Mantenimiento continuo, soporte y pequeños ajustes incluidos cada mes.',
      'Equilibrio ideal entre propiedad inicial y respaldo técnico permanente.',
    ],
    cons: [
      'Requiere un desembolso inicial mayor que la suscripción mensual pura.',
    ],
    bestFor: 'Gimnasios independientes que quieren cuota mensual baja con soporte continuo garantizado.',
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
  toroOficinistaSrc?: string;
  toroActionSrc?: string;
  toroJiujitsuSrc?: string;
  toroBoxeoSrc?: string;
  preparedDate?: string;
}

const SHARED_DOSSIER_PRINT_CSS = `
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Space+Grotesk:wght@500;600;700&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 portrait; margin: 0; }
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
      font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      -webkit-font-smoothing: antialiased;
    }
    h1, h2, h3, .cover-title, .sec-title, .model-title, .kpi-val, .price-val, .td-num, .step-num {
      font-family: "Space Grotesk", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    .page {
      width: 210mm;
      min-height: 297mm;
      margin: 0 auto 14px auto;
      background: #06080D;
      position: relative;
      overflow: hidden;
      padding: 14mm 15mm 14mm 15mm;
      border: 1px solid rgba(255,255,255,0.08);
      page-break-after: always;
      break-after: page;
    }
    .page:last-child { page-break-after: auto; break-after: auto; margin-bottom: 0; }
    .top-glow {
      position: absolute; top: -90px; right: -80px; width: 340px; height: 340px; border-radius: 50%;
      background: radial-gradient(circle, rgba(0,168,255,0.22) 0%, rgba(0,168,255,0) 70%); pointer-events: none;
    }
    .page-header {
      display: flex; justify-content: space-between; align-items: center;
      padding-bottom: 10px; margin-bottom: 14px; border-bottom: 1px solid rgba(255,255,255,0.12);
    }
    .header-logo { height: 34px; width: auto; object-fit: contain; border-radius: 6px; }
    .header-meta { text-align: right; font-size: 9px; letter-spacing: 0.14em; text-transform: uppercase; color: #94A3B8; }
    .header-meta strong { display: block; color: #00A8FF; font-size: 10px; margin-bottom: 2px; }
    .header-meta.internal strong { color: #FBBF24; }
    .cover-wrap { display: flex; flex-direction: column; justify-content: space-between; min-height: 266mm; }
    .cover-logo-box { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 1px solid rgba(255,255,255,0.1); padding-bottom: 14px; }
    .cover-logo-img { width: 220px; height: auto; border-radius: 10px; border: 1px solid rgba(0,168,255,0.28); }
    .cover-doc-meta { text-align: right; font-size: 10px; color: #94A3B8; line-height: 1.6; }
    .cover-doc-meta strong { color: #F8FAFC; display: block; font-size: 11px; letter-spacing: 0.12em; text-transform: uppercase; }
    .cover-hero { display: grid; grid-template-columns: 1.18fr 0.85fr; gap: 20px; align-items: center; margin: 18px 0; }
    .eyebrow { font-size: 10px; font-weight: 700; letter-spacing: 0.16em; text-transform: uppercase; color: #00A8FF; margin-bottom: 8px; }
    .eyebrow.gold { color: #FBBF24; }
    .cover-title { font-size: 30px; line-height: 1.07; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 12px 0; color: #FFFFFF; }
    .cover-title span { color: #00A8FF; }
    .cover-lead { font-size: 11.8px; line-height: 1.6; color: #CBD5E1; margin: 0 0 16px 0; }
    .cover-avatar-frame { border-radius: 14px; overflow: hidden; border: 1px solid rgba(0,168,255,0.4); background: #0D121B; }
    .cover-avatar-img { width: 100%; height: 290px; object-fit: cover; object-position: center top; display: block; }
    .cover-avatar-caption { padding: 10px 12px; background: #080C14; border-top: 1px solid rgba(255,255,255,0.1); font-size: 9.8px; color: #CBD5E1; }
    .cover-avatar-caption strong { display: block; color: #FFFFFF; font-size: 10.5px; letter-spacing: 0.06em; text-transform: uppercase; margin-bottom: 2px; }
    .kpi-strip { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin-top: 8px; }
    .kpi-box { background: #0D121B; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 11px; }
    .kpi-box.gold { border-color: rgba(251,191,36,0.45); }
    .kpi-label { font-size: 8.5px; text-transform: uppercase; letter-spacing: 0.1em; color: #94A3B8; display: block; margin-bottom: 4px; }
    .kpi-val { font-size: 17px; font-weight: 700; color: #FFFFFF; font-variant-numeric: tabular-nums; display: block; }
    .kpi-val.cyan { color: #00A8FF; }
    .kpi-val.gold { color: #FBBF24; }
    .kpi-note { font-size: 8.8px; color: #94A3B8; margin-top: 3px; display: block; }
    .sec-kicker { font-size: 9.2px; letter-spacing: 0.15em; text-transform: uppercase; color: #00A8FF; font-weight: 700; margin-bottom: 4px; }
    .sec-kicker.gold { color: #FBBF24; }
    .sec-title { font-size: 20px; font-weight: 700; letter-spacing: -0.02em; margin: 0 0 7px 0; color: #FFFFFF; }
    .sec-lead { font-size: 10.6px; line-height: 1.52; color: #CBD5E1; margin: 0 0 12px 0; }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 11px; margin-bottom: 12px; }
    .panel { background: #0D121B; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 12px; }
    .panel.accent { border-color: rgba(0,168,255,0.42); background: linear-gradient(180deg, rgba(0,168,255,0.09) 0%, #0D121B 100%); }
    .panel.gold-accent { border-color: rgba(251,191,36,0.45); background: linear-gradient(180deg, rgba(251,191,36,0.08) 0%, #0D121B 100%); }
    .panel-tag { font-size: 8.8px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.13em; color: #00A8FF; margin-bottom: 4px; }
    .panel.gold-accent .panel-tag { color: #FBBF24; }
    .panel h3 { margin: 0 0 5px 0; font-size: 13px; color: #FFFFFF; }
    .panel p, .panel li { font-size: 9.8px; line-height: 1.48; color: #CBD5E1; margin: 0; }
    .panel ul { margin: 5px 0 0 0; padding-left: 14px; }
    .panel li { margin-bottom: 3px; }
    .step-row { display: flex; gap: 10px; padding: 8px 10px; background: #0D121B; border: 1px solid rgba(255,255,255,0.09); border-radius: 8px; margin-bottom: 6px; }
    .step-num { font-size: 13.5px; font-weight: 700; color: #00A8FF; min-width: 24px; font-variant-numeric: tabular-nums; }
    .step-body { flex: 1; }
    .step-head { display: flex; justify-content: space-between; gap: 8px; align-items: baseline; margin-bottom: 2px; }
    .step-title { font-size: 10.6px; font-weight: 700; color: #FFFFFF; }
    .step-time { font-size: 9px; font-weight: 700; color: #FBBF24; white-space: nowrap; }
    .step-desc { margin: 0; font-size: 9.5px; line-height: 1.42; color: #CBD5E1; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 11px; font-size: 9.6px; }
    th { text-align: left; padding: 7px 8px; background: #0D1522; color: #94A3B8; font-size: 8.4px; letter-spacing: 0.11em; text-transform: uppercase; border-bottom: 1px solid rgba(255,255,255,0.16); }
    td { padding: 7.5px 8px; border-bottom: 1px solid rgba(255,255,255,0.08); color: #E2E8F0; vertical-align: top; line-height: 1.38; }
    .td-sub { font-size: 8.6px; color: #94A3B8; margin-top: 2px; }
    .td-phase { color: #00A8FF; font-weight: 600; white-space: nowrap; }
    .td-num { font-weight: 700; font-variant-numeric: tabular-nums; white-space: nowrap; color: #FFFFFF; }
    tr.row-ours td { background: rgba(0,168,255,0.12); border-top: 1px solid rgba(0,168,255,0.45); border-bottom: 1px solid rgba(0,168,255,0.45); color: #FFFFFF; }
    .models-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 12px; }
    .model-card { background: #0D121B; border: 1px solid rgba(255,255,255,0.12); border-radius: 10px; padding: 11px; display: flex; flex-direction: column; }
    .model-card-rec { border-color: rgba(251,191,36,0.62); background: linear-gradient(180deg, rgba(251,191,36,0.1) 0%, #0D121B 100%); }
    .model-code { font-size: 8.4px; font-weight: 700; letter-spacing: 0.13em; color: #00A8FF; margin-bottom: 4px; }
    .model-card-rec .model-code { color: #FBBF24; }
    .model-title { font-size: 12.2px; font-weight: 700; margin: 0 0 4px 0; color: #FFFFFF; }
    .model-sub { font-size: 9px; color: #94A3B8; margin: 0 0 9px 0; line-height: 1.35; }
    .model-price-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; padding: 7px; background: rgba(6,8,13,0.75); border: 1px solid rgba(255,255,255,0.08); border-radius: 7px; margin-bottom: 8px; }
    .mini-label { display: block; font-size: 7.4px; letter-spacing: 0.1em; color: #94A3B8; margin-bottom: 2px; }
    .price-val { font-size: 10.8px; color: #FFFFFF; font-variant-numeric: tabular-nums; }
    .price-val.cyan { color: #00A8FF; }
    .model-policy { font-size: 8.8px; line-height: 1.38; color: #E2E8F0; margin-bottom: 7px; padding-bottom: 7px; border-bottom: 1px solid rgba(255,255,255,0.08); }
    .model-list { margin: 0 0 7px 0; padding-left: 14px; font-size: 8.8px; line-height: 1.4; color: #CBD5E1; flex: 1; }
    .model-list li { margin-bottom: 3.5px; }
    .model-best { font-size: 8.6px; color: #94A3B8; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 6px; }
    .apps-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-bottom: 10px; }
    .app-card { background: #0D121B; border: 1px solid rgba(255,255,255,0.1); border-radius: 10px; padding: 10px; display: flex; gap: 10px; align-items: flex-start; }
    .app-avatar { width: 62px; height: 62px; border-radius: 8px; object-fit: cover; object-position: top; border: 1px solid rgba(0,168,255,0.4); flex-shrink: 0; }
    .app-card h3 { margin: 2px 0 4px 0; font-size: 11.5px; color: #FFFFFF; }
    .app-card p { margin: 0; font-size: 9px; line-height: 1.42; color: #CBD5E1; }
    .closing-banner { display: grid; grid-template-columns: 108px 1fr; gap: 14px; align-items: center; background: linear-gradient(135deg, #0D1625 0%, #0A0F19 100%); border: 1px solid rgba(0,168,255,0.4); border-radius: 12px; padding: 12px; margin-top: 8px; }
    .closing-avatar { width: 108px; height: 108px; border-radius: 10px; object-fit: cover; object-position: top; border: 1px solid rgba(255,255,255,0.16); }
    .page-footer { position: absolute; left: 15mm; right: 15mm; bottom: 8mm; display: flex; justify-content: space-between; font-size: 8.2px; color: #64748B; border-top: 1px solid rgba(255,255,255,0.08); padding-top: 6px; }
    @media print {
      body { background: #06080D; }
      .page { margin: 0; border: none; width: 210mm; height: 297mm; }
    }
  </style>
`;

/**
 * DOSSIER 1 (INTERNO DIRECCIÓN):
 * Exclusivo para dirección/socios fundadores de FitnessDreams Benidorm.
 * Incluye costes reales de arranque en enero, arquitectura de fiabilidad ante alto volumen
 * (300 a 3.000 socios), pasos a tiendas y calculadora de rentabilidad por venta a terceros.
 */
export function buildInternalLaunchDossierHtml(options?: DossierExportOptions): string {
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
  const toroOficinista = escapeHtml(
    options?.toroOficinistaSrc || DOSSIER_BRAND_ASSETS.toroOficinistaUrl,
  );
  const toroHero = escapeHtml(options?.toroHeroSrc || DOSSIER_BRAND_ASSETS.toroHeroUrl);

  const simPagoUnico = calculateCommercialSimulation('pago-unico', clubs);
  const simMensual = calculateCommercialSimulation('saas-mensual', clubs);
  const simHibrido = calculateCommercialSimulation('hibrido', clubs);
  const sim5 = calculateCommercialSimulation('saas-mensual', 5);
  const sim10 = calculateCommercialSimulation('saas-mensual', 10);
  const sim25 = calculateCommercialSimulation('saas-mensual', 25);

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

  const scalingRowsHtml = RELIABILITY_SCALING_TIERS.map(
    (tier, idx) => `
      <tr class="${idx === 0 ? 'row-ours' : ''}">
        <td><strong>${escapeHtml(tier.membersRange)}</strong><div class="td-sub">${escapeHtml(tier.stageLabel)}</div></td>
        <td>${escapeHtml(tier.vercelPlan)}</td>
        <td class="td-num">${escapeHtml(tier.firebaseEstimate)}</td>
        <td class="td-num">${escapeHtml(tier.totalMonthlyRange)}</td>
        <td>${escapeHtml(tier.capacitySummary)}</td>
      </tr>`,
  ).join('');

  const guaranteesHtml = RELIABILITY_GUARANTEES.map(
    (g) => `
      <div class="panel">
        <div class="panel-tag">GARANTÍA ${escapeHtml(g.code)}</div>
        <h3>${escapeHtml(g.title)}</h3>
        <p>${escapeHtml(g.detail)}</p>
      </div>`,
  ).join('');

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Dossier Interno Dirección · Arranque Enero, Fiabilidad y Negocio · FitnessDreams Benidorm</title>
  ${SHARED_DOSSIER_PRINT_CSS}
</head>
<body>
  <!-- PÁGINA 1: PORTADA INTERNA -->
  <section class="page">
    <div class="top-glow"></div>
    <div class="cover-wrap">
      <div>
        <div class="cover-logo-box">
          <img src="${logoFull}" alt="FitnessDreams Benidorm" class="cover-logo-img" />
          <div class="cover-doc-meta">
            <strong style="color:#FBBF24;">DOCUMENTO INTERNO DE DIRECCIÓN</strong>
            Uso exclusivo interno · NO entregar a clientes externos<br/>
            Fecha: ${escapeHtml(dateLabel)}<br/>
            Arranque Enero · Escalado sin Caídas · Calculadora de Negocio
          </div>
        </div>

        <div class="cover-hero">
          <div>
            <div class="eyebrow gold">PLAN INTERNO · APERTURA ENERO Y RENTABILIDAD</div>
            <h1 class="cover-title">
              Puesta en marcha real en <span>Enero</span>, fiabilidad total y <span>calculadora de negocio</span>.
            </h1>
            <p class="cover-lead">
              Desglose exacto de la inversión necesaria para operar en enero sin riesgos técnicos, garantía de rendimiento ante alto tráfico y miles de socios, hoja de ruta a Google Play y App Store, y proyección financiera real al comercializar la plataforma a otros gimnasios.
            </p>
            <div class="panel gold-accent">
              <div class="panel-tag">RESUMEN DE INVERSIÓN PROPIA</div>
              <h3>Arranque Software ~127 € + 25–45 €/mes (Ahorro &gt;2.400 €/año)</h3>
              <p>
                Abrimos el 1 de enero al 100% con dominio propio, Vercel Pro y Firebase Blaze. En febrero publicamos la App de Socios en Google Play y App Store mientras la infraestructura escala automáticamente sin caídas.
              </p>
            </div>
          </div>

          <div class="cover-avatar-frame">
            <img src="${toroOficinista}" alt="Toro Oficinista · Dirección FitnessDreams" class="cover-avatar-img" />
            <div class="cover-avatar-caption">
              <strong>Control Interno de Dirección</strong>
              Costes reales de nube, estabilidad técnica y márgenes netos (&gt;85%) para la dirección del club.
            </div>
          </div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box">
            <span class="kpi-label">Inversión Software</span>
            <span class="kpi-val cyan">~127 €</span>
            <span class="kpi-note">Dominio + Google Play + Apple</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-label">Nube Enero (350 socios)</span>
            <span class="kpi-val">25 – 35 €/mes</span>
            <span class="kpi-note">Vercel Pro + Firebase Blaze</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-label">Coste por Club Cliente</span>
            <span class="kpi-val cyan">10 – 25 €/mes</span>
            <span class="kpi-note">Margen bruto &gt;85%</span>
          </div>
          <div class="kpi-box gold">
            <span class="kpi-label">Proyección ${clubs} Clubes</span>
            <span class="kpi-val gold">${escapeHtml(formatEurInt(simMensual.year1GrossEur))}</span>
            <span class="kpi-note">Año 1 Plan Pro Mensual</span>
          </div>
        </div>
      </div>

      <div class="panel accent">
        <div class="panel-tag">CONFIDENCIALIDAD COMERCIAL</div>
        <h3>Por qué este documento está separado del Dossier para Clientes</h3>
        <p>
          Este dosier contiene nuestros costes internos de infraestructura (dominio, Vercel, Firebase, cuentas de tienda) y nuestros márgenes netos al vender la app a terceros. Para presentar o enviar a otros gimnasios dispones del <strong>Dossier Comercial para Gimnasios</strong>, completamente limpio de costes internos.
        </p>
      </div>
    </div>
    <div class="page-footer">
      <span>CONFIDENCIAL · USO EXCLUSIVO DIRECCIÓN FITNESSDREAMS BENIDORM</span>
      <span>PÁGINA 1 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 2: PRESUPUESTO ENERO Y PASOS A TIENDAS -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta internal">
        <strong>01 · INVERSIÓN ENERO Y TIENDAS</strong>
        DESGLOSE EXACTO DE ARRANQUE REAL
      </div>
    </div>

    <div class="sec-kicker gold">BLOQUE 01 · QUÉ TENEMOS QUE GASTAR PARA ARRANCAR EN ENERO</div>
    <h2 class="sec-title">Presupuesto exacto de puesta en producción</h2>
    <p class="sec-lead">
      Arrancamos el 1 de enero con PWA bajo dominio propio (sin depender de plazos de aprobación de Apple/Google y pudiendo actualizar al instante). En febrero publicamos SOLO la App de Socios en Google Play y App Store; Dirección, TPV, Lector QR y Coaches siguen en web privada.
    </p>

    <table>
      <thead>
        <tr>
          <th style="width:45%;">Concepto</th>
          <th style="width:19%;">Cuándo</th>
          <th style="width:18%;">Inversión Inicial</th>
          <th style="width:18%;">Coste Mensual</th>
        </tr>
      </thead>
      <tbody>
        ${budgetRowsHtml}
      </tbody>
    </table>

    <div class="two-col">
      <div class="panel accent">
        <div class="panel-tag">TOTAL SOFTWARE + TIENDAS (SIN HARDWARE)</div>
        <h3>~127 € inicial · 25 – 45 €/mes</h3>
        <p>Frente a pagar 200–320 €/mes a proveedores externos, el club ahorra más de 2.400 €/año siendo dueño del 100% del sistema.</p>
      </div>
      <div class="panel">
        <div class="panel-tag">CON HARDWARE FIJO PUERTAS (OPCIONAL)</div>
        <h3>~580 – 1.030 € inicial · 25 – 45 €/mes</h3>
        <p>Podemos abrir enero con el lector Tera actual e instalar los 2 lectores fijos 12V con relé de contacto seco al montar el torno definitivo.</p>
      </div>
    </div>

    <div class="sec-kicker" style="margin-top:8px;">HOJA DE RUTA PASO A PASO A GOOGLE PLAY Y APP STORE (FEBRERO)</div>
    ${stepsHtml}

    <div class="page-footer">
      <span>CONFIDENCIAL · USO EXCLUSIVO DIRECCIÓN FITNESSDREAMS BENIDORM</span>
      <span>PÁGINA 2 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 3: FIABILIDAD Y ESCALADO ANTE ALTO USO / MUCHOS USUARIOS -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta internal">
        <strong>02 · FIABILIDAD Y ESCALADO SIN CAÍDAS</strong>
        GARANTÍA DE RENDIMIENTO CON ALTO VOLUMEN
      </div>
    </div>

    <div class="sec-kicker gold">BLOQUE 02 · PREPARADOS PARA MUCHOS USUARIOS Y HORAS PUNTA</div>
    <h2 class="sec-title">Cómo garantizamos que la app no falle nunca en producción</h2>
    <p class="sec-lead">
      La plataforma no corre en un servidor casero ni en un plan gratuito limitado: al pasar a <strong>Vercel Pro + Firebase Blaze (Google Cloud)</strong>, la capacidad se ajusta automáticamente al número real de socios conectados, soportando desde 300 hasta más de 3.000 usuarios activos sin caídas ni ralentizaciones.
    </p>

    <div class="two-col">
      ${guaranteesHtml}
    </div>

    <div class="sec-kicker" style="margin-top:8px;">ESCALADO REAL DE COSTES SEGÚN CRECIMIENTO DE SOCIOS</div>
    <table>
      <thead>
        <tr>
          <th style="width:20%;">Volumen de Socios</th>
          <th style="width:18%;">Hosting CDN</th>
          <th style="width:16%;">Firebase Blaze</th>
          <th style="width:16%;">Total Mensual</th>
          <th style="width:30%;">Capacidad Garantizada</th>
        </tr>
      </thead>
      <tbody>
        ${scalingRowsHtml}
      </tbody>
    </table>

    <div class="panel gold-accent">
      <div class="panel-tag">QUÉ NOS SUPONE REPLICAR LA APP PARA OTROS GIMNASIOS</div>
      <h3>Alta en 1–2 días · Coste nube de 10–25 €/mes por club · Margen &gt;85%</h3>
      <p>
        Una vez parametrizada la plantilla multi-club (logo, colores, avatar, tarifas y salas en configuración), cada gimnasio cliente nuevo tiene su propia instancia aislada en Firebase y Vercel. Su mantenimiento en la nube nos cuesta solo 10–25 €/mes, lo que deja un margen bruto superior al 85% vendiendo suscripciones de 139–219 €/mes.
      </p>
    </div>

    <div class="page-footer">
      <span>CONFIDENCIAL · USO EXCLUSIVO DIRECCIÓN FITNESSDREAMS BENIDORM</span>
      <span>PÁGINA 3 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 4: CALCULADORA DE RENTABILIDAD AL VENDER A OTROS GIMNASIOS -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta internal">
        <strong>03 · CALCULADORA DE NEGOCIO B2B</strong>
        SIMULACIÓN PARA ${clubs} GIMNASIOS CLIENTES
      </div>
    </div>

    <div class="sec-kicker gold">BLOQUE 03 · RENTABILIDAD INTERNA VENDIENDO A OTROS GIMNASIOS</div>
    <h2 class="sec-title">Comparativa financiera: Pago Único vs Cuota Mensual vs Híbrido</h2>
    <p class="sec-lead">
      Proyección calculada para <strong>${clubs} gimnasios clientes</strong> comparando nuestros tres modelos de comercialización y el beneficio neto tras descontar el coste real de infraestructura en la nube.
    </p>

    <table>
      <thead>
        <tr>
          <th style="width:32%;">Modelo Comercial (${clubs} clubes)</th>
          <th style="width:17%;">Recurrente / Mes</th>
          <th style="width:17%;">Facturación Año 1</th>
          <th style="width:17%;">Acumulado 3 Años</th>
          <th style="width:17%;">Beneficio Neto 3 Años</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>Opción A · Pago Único sin cuota</strong><div class="td-sub">Media 5.200 € + 480 €/año cambios</div></td>
          <td class="td-num">0 €/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(simPagoUnico.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simPagoUnico.year3GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simPagoUnico.year3NetEur))}</td>
        </tr>
        <tr class="row-ours">
          <td><strong>Opción B · Suscripción Mensual Pro (Recomendada)</strong><div class="td-sub">Alta 790 € + 219 €/mes · cambios &lt;2h/mes</div></td>
          <td class="td-num">${escapeHtml(formatEurInt(simMensual.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(simMensual.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simMensual.year3GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simMensual.year3NetEur))} (${simMensual.grossMarginPct}%)</td>
        </tr>
        <tr>
          <td><strong>Opción C · Modelo Híbrido</strong><div class="td-sub">Licencia 2.200 € + 89 €/mes mantenimiento</div></td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.year3GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(simHibrido.year3NetEur))} (${simHibrido.grossMarginPct}%)</td>
        </tr>
      </tbody>
    </table>

    <div class="sec-kicker" style="margin-top:10px;">ESCALA DE INGRESOS · PLAN PRO MENSUAL (219 €/MES + 790 € ALTA)</div>
    <table>
      <thead>
        <tr>
          <th style="width:25%;">Cartera de Clubes</th>
          <th style="width:25%;">Ingreso Fijo Mensual</th>
          <th style="width:25%;">Facturación Año 1</th>
          <th style="width:25%;">Acumulado 3 Años</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>5 Gimnasios</strong></td>
          <td class="td-num">${escapeHtml(formatEurInt(sim5.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(sim5.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(sim5.year3GrossEur))}</td>
        </tr>
        <tr class="row-ours">
          <td><strong>10 Gimnasios</strong></td>
          <td class="td-num">${escapeHtml(formatEurInt(sim10.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(sim10.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(sim10.year3GrossEur))}</td>
        </tr>
        <tr>
          <td><strong>25 Gimnasios</strong></td>
          <td class="td-num">${escapeHtml(formatEurInt(sim25.monthlyRecurringEur))}/mes</td>
          <td class="td-num">${escapeHtml(formatEurInt(sim25.year1GrossEur))}</td>
          <td class="td-num">${escapeHtml(formatEurInt(sim25.year3GrossEur))}</td>
        </tr>
      </tbody>
    </table>

    <div class="closing-banner">
      <img src="${toroHero}" alt="Toro FitnessDreams" class="closing-avatar" />
      <div>
        <div class="panel-tag">DECISIÓN RECOMENDADA PARA DIRECCIÓN</div>
        <h3 style="margin:0 0 6px 0;font-size:13px;color:#FFFFFF;">
          1) Activar dominio + Vercel Pro + Firebase Blaze en diciembre · 2) Abrir 100% fiables en enero · 3) Subir App Socios a tiendas en febrero y comercializar en primavera
        </h3>
        <p style="margin:0;font-size:9.8px;line-height:1.5;color:#CBD5E1;">
          Para vender a otros clubes liderar con la <strong style="color:#00A8FF;">Opción B (139–219 €/mes + 590–990 € alta)</strong> por sus ingresos recurrentes y margen &gt;85%; ofrecer la <strong style="color:#FBBF24;">Opción A (3.500–6.900 € + 65 €/h cambios)</strong> solo a gimnasios que exijan pago único sin mensualidad.
        </p>
      </div>
    </div>

    <div class="page-footer">
      <span>CONFIDENCIAL · USO EXCLUSIVO DIRECCIÓN FITNESSDREAMS BENIDORM</span>
      <span>PÁGINA 4 / 4</span>
    </div>
  </section>
</body>
</html>`;
}

/**
 * DOSSIER 2 (COMERCIAL PARA CLIENTES / OTROS GIMNASIOS):
 * 100% limpio para entregar o enviar a cualquier dueño de gimnasio o socio inversor externo.
 * CERO costes internos de servidor/dominio/tiendas y CERO márgenes internos.
 */
export function buildCommercialClientDossierHtml(options?: DossierExportOptions): string {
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
  const toroOficinista = escapeHtml(
    options?.toroOficinistaSrc || DOSSIER_BRAND_ASSETS.toroOficinistaUrl,
  );
  const toroAction = escapeHtml(options?.toroActionSrc || DOSSIER_BRAND_ASSETS.toroActionUrl);
  const toroJiujitsu = escapeHtml(
    options?.toroJiujitsuSrc || DOSSIER_BRAND_ASSETS.toroJiujitsuUrl,
  );
  const toroBoxeo = escapeHtml(options?.toroBoxeoSrc || DOSSIER_BRAND_ASSETS.toroBoxeoUrl);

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
  <title>Dossier Comercial · FitnessDreams OS | Suite Digital para Gimnasios</title>
  ${SHARED_DOSSIER_PRINT_CSS}
</head>
<body>
  <!-- PÁGINA 1: PORTADA COMERCIAL PARA GIMNASIOS -->
  <section class="page">
    <div class="top-glow"></div>
    <div class="cover-wrap">
      <div>
        <div class="cover-logo-box">
          <img src="${logoFull}" alt="FitnessDreams Benidorm" class="cover-logo-img" />
          <div class="cover-doc-meta">
            <strong>Dossier Comercial · FitnessDreams OS</strong>
            Suite Digital Todo-en-Uno 100% Personalizable<br/>
            Fecha: ${escapeHtml(dateLabel)}<br/>
            Buque Insignia Real · FitnessDreams Benidorm
          </div>
        </div>

        <div class="cover-hero">
          <div>
            <div class="eyebrow">FITNESSDREAMS OS · SUITE MARCA PROPIA</div>
            <h1 class="cover-title">
              El sistema operativo completo para <span>gimnasios del futuro</span>.
            </h1>
            <p class="cover-lead">
              Una plataforma integral dividida en <strong>6 aplicaciones independientes conectadas en tiempo real</strong>: Dirección y TPV, App de Socios, Coaches de Sala, Jiu-Jitsu, Boxeo y Kiosco Lector QR. Personalizada al 100% con el logotipo, los colores y el avatar de tu gimnasio.
            </p>
            <div class="panel accent">
              <div class="panel-tag">DISEÑADA DESDE DENTRO DE UN GIMNASIO REAL</div>
              <h3>Todo lo que tu club necesita en un solo ecosistema conectado</h3>
              <p>
                Elimina el caos de combinar 4 programas distintos: gestiona accesos QR entrada/salida, aforo en tiempo real, TPV con Cierre Z y facturas A4, taquillas, entrenadores y fidelización de socios desde una sola plataforma con tu marca.
              </p>
            </div>
          </div>

          <div class="cover-avatar-frame">
            <img src="${toroHero}" alt="Avatar Oficial FitnessDreams OS" class="cover-avatar-img" />
            <div class="cover-avatar-caption">
              <strong>Tu Marca y Tu Avatar como Protagonistas</strong>
              Adaptamos toda la experiencia visual con tu identidad para que tu gimnasio destaque desde el primer día.
            </div>
          </div>
        </div>

        <div class="kpi-strip">
          <div class="kpi-box">
            <span class="kpi-label">Arquitectura</span>
            <span class="kpi-val cyan">6 Apps</span>
            <span class="kpi-note">Conectadas en tiempo real</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-label">Identidad Visual</span>
            <span class="kpi-val">100% Propia</span>
            <span class="kpi-note">Web, Android e iOS</span>
          </div>
          <div class="kpi-box">
            <span class="kpi-label">Control Diario</span>
            <span class="kpi-val cyan">TPV + QR</span>
            <span class="kpi-note">Facturas A4, Cierre Z y Aforo</span>
          </div>
          <div class="kpi-box gold">
            <span class="kpi-label">Retención</span>
            <span class="kpi-val gold">Gym Bro</span>
            <span class="kpi-note">Retos, puntos e invitados</span>
          </div>
        </div>
      </div>

      <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:12px;">
        <div class="sec-kicker" style="margin-bottom:8px;">ECOSISTEMA MULTIFUNCIÓN CON IDENTIDAD PROPIA POR PERFIL</div>
        <div style="display:grid;grid-template-columns:repeat(5,1fr);gap:8px;">
          <div style="text-align:center;">
            <img src="${toroOficinista}" alt="Dirección y TPV" style="width:100%;height:78px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid rgba(0,168,255,0.45);" />
            <div style="font-size:8.5px;font-weight:700;color:#FFFFFF;margin-top:4px;">01 · Dirección y TPV</div>
          </div>
          <div style="text-align:center;">
            <img src="${toroHero}" alt="App Socios" style="width:100%;height:78px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid rgba(0,168,255,0.45);" />
            <div style="font-size:8.5px;font-weight:700;color:#FFFFFF;margin-top:4px;">02 · App Socios</div>
          </div>
          <div style="text-align:center;">
            <img src="${toroAction}" alt="Coaches Sala" style="width:100%;height:78px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid rgba(0,168,255,0.45);" />
            <div style="font-size:8.5px;font-weight:700;color:#FFFFFF;margin-top:4px;">03 · Coaches Sala</div>
          </div>
          <div style="text-align:center;">
            <img src="${toroJiujitsu}" alt="Jiu-Jitsu" style="width:100%;height:78px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid rgba(0,168,255,0.45);" />
            <div style="font-size:8.5px;font-weight:700;color:#FFFFFF;margin-top:4px;">04 · Jiu-Jitsu</div>
          </div>
          <div style="text-align:center;">
            <img src="${toroBoxeo}" alt="Boxeo" style="width:100%;height:78px;object-fit:cover;object-position:top;border-radius:8px;border:1px solid rgba(0,168,255,0.45);" />
            <div style="font-size:8.5px;font-weight:700;color:#FFFFFF;margin-top:4px;">05 · Boxeo</div>
          </div>
        </div>
      </div>
    </div>
    <div class="page-footer">
      <span>FITNESSDREAMS OS · DOSSIER COMERCIAL PARA GIMNASIOS</span>
      <span>PÁGINA 1 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 2: ARQUITECTURA MULTIFUNCIÓN (6 APPS ESPECIALIZADAS) -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta">
        <strong>01 · UN CLUB, 6 APPS ESPECIALIZADAS</strong>
        ARQUITECTURA MULTIFUNCIÓN EN TIEMPO REAL
      </div>
    </div>

    <div class="sec-kicker">BLOQUE 01 · UN SISTEMA DIVIDIDO POR ROLES PARA MÁXIMA VELOCIDAD</div>
    <h2 class="sec-title">Qué gestiona tu gimnasio desde cada aplicación</h2>
    <p class="sec-lead">
      En lugar de un programa pesado donde recepción, entrenadores y socios se estorban, nuestra plataforma ofrece una aplicación dedicada y optimizada para cada perfil del club, todas sincronizadas al instante.
    </p>

    <div class="apps-grid">
      <div class="app-card" style="grid-column: span 2; border-color: rgba(0,168,255,0.42);">
        <img src="${toroOficinista}" alt="Toro Oficinista" class="app-avatar" style="width:82px;height:82px;" />
        <div>
          <div class="panel-tag">01 · APP DE DIRECCIÓN, RECEPCIÓN Y TPV</div>
          <h3>El centro de mando financiero y operativo del club</h3>
          <p>
            <strong>CRM de socios:</strong> altas rápidas, foto desde móvil por QR, control de cuotas y bloqueo/desbloqueo de acceso en 1 clic.
            <strong>TPV y contabilidad:</strong> efectivo/tarjeta, tickets térmicos, facturas oficiales A4 legales y Cierre de Caja Z diario automático.
            <strong>Aforo y horas críticas:</strong> registro exacto de entradas y salidas para ver cuántas personas hay dentro y dimensionar turnos de personal.
            <strong>Operativa extra:</strong> taquillas, fichaje QR de empleados, tablón de anuncios, buzón de sugerencias y cartelería QR.
          </p>
        </div>
      </div>

      <div class="app-card" style="grid-column: span 2;">
        <img src="${toroHero}" alt="Toro Socio" class="app-avatar" style="width:82px;height:82px;" />
        <div>
          <div class="panel-tag">02 · APP DE SOCIOS (WEB PWA, ANDROID E IPHONE)</div>
          <h3>Experiencia de club premium en el bolsillo del socio</h3>
          <p>
            <strong>Pase QR dinámico personal</strong> para abrir tornos/puertas de entrada y salida.
            <strong>Mapa interactivo de salas</strong> con vídeo tour, catálogo de máquinas y seguimiento de entrenamientos.
            <strong>Autogestión completa:</strong> reserva de clases colectivas, historial de pagos, facturas descargables y taquillas.
            <strong>Comunidad "Gym Bro":</strong> retos entre socios, ranking de puntos canjeables, pases de invitado y chat directo con coaches.
          </p>
        </div>
      </div>

      <div class="app-card">
        <img src="${toroAction}" alt="Toro Coach" class="app-avatar" />
        <div>
          <div class="panel-tag">03 · APP COACHES DE SALA</div>
          <h3>Musculación y entrenamiento personal</h3>
          <p>Creación y envío de rutinas personalizadas al móvil del socio, seguimiento de marcas y chat privado 1 a 1.</p>
        </div>
      </div>

      <div class="app-card">
        <img src="${toroJiujitsu}" alt="Toro Jiu-Jitsu" class="app-avatar" />
        <div>
          <div class="panel-tag">04 · APP EXCLUSIVA JIU-JITSU</div>
          <h3>Artes marciales y control de tatami</h3>
          <p>App dedicada para el instructor: listado de alumnos de la disciplina, horarios, asistencia y avisos directos al grupo.</p>
        </div>
      </div>

      <div class="app-card">
        <img src="${toroBoxeo}" alt="Toro Boxeador" class="app-avatar" />
        <div>
          <div class="panel-tag">05 · APP EXCLUSIVA BOXEO</div>
          <h3>Clases de ring y preparación física</h3>
          <p>Gestión de plazas, sesiones técnicas/físicas de boxeo, comunidad del ring y seguimiento individual de alumnos.</p>
        </div>
      </div>

      <div class="app-card" style="border-color: rgba(0,168,255,0.35);">
        <div>
          <div class="panel-tag">06 · APP KIOSCO LECTOR QR (PUERTAS Y TORNOS)</div>
          <h3>Control de accesos entrada y salida en milisegundos</h3>
          <p>Funciona en cualquier tablet o PC con lector óptico fijo o inalámbrico. Frena impagos automáticamente, diferencia entrada y salida para aforo real y acciona el relé de apertura de la puerta o torno.</p>
        </div>
      </div>
    </div>

    <div class="page-footer">
      <span>FITNESSDREAMS OS · DOSSIER COMERCIAL PARA GIMNASIOS</span>
      <span>PÁGINA 2 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 3: DESPLIEGUE SIN FRICCIONES Y ESTUDIO DE MERCADO -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta">
        <strong>02 · TECNOLOGÍA Y COMPARATIVA ESPAÑA</strong>
        DESPLIEGUE RÁPIDO · POSICIONAMIENTO COMPETITIVO
      </div>
    </div>

    <div class="sec-kicker">BLOQUE 02 · DESPLIEGUE SIN FRICCIONES</div>
    <h2 class="sec-title">Arranca desde el Día 1 y escala a Google Play y App Store</h2>
    <div class="two-col">
      <div class="panel accent">
        <div class="panel-tag">DÍA 1 · ARRANQUE INMEDIATO CON TU DOMINIO</div>
        <h3>Web App Instalable (PWA) en Android e iPhone</h3>
        <ul>
          <li>Tu gimnasio opera desde el primer día con su propia URL corporativa e icono oficial en pantalla de inicio.</li>
          <li>Actualizaciones instantáneas de tarifas, clases o promociones sin esperar revisiones externas.</li>
          <li>Dirección, TPV, Lector QR y Coaches siempre seguros en entorno privado del personal.</li>
        </ul>
      </div>
      <div class="panel gold-accent">
        <div class="panel-tag">PRESENCIA OFICIAL EN TIENDAS</div>
        <h3>App de Socios en Google Play y Apple App Store</h3>
        <ul>
          <li>Tus socios descargan la app buscando el nombre oficial de tu gimnasio en Google Play y App Store.</li>
          <li>Notificaciones push nativas en iPhone y Android para avisos de clases, retos y renovaciones.</li>
          <li>100% personalizada con tu logotipo, colores corporativos y tu propia mascota o identidad.</li>
        </ul>
      </div>
    </div>

    <div class="sec-kicker" style="margin-top:10px;">BLOQUE 03 · COMPARATIVA DE MERCADO EN ESPAÑA</div>
    <h2 class="sec-title">Más potencia todo-en-uno por menos inversión mensual</h2>
    <p class="sec-lead">
      Frente a plataformas tradicionales que cobran módulos aparte o fuerzan a usar apps genéricas sin personalidad, nuestra suite entrega el paquete completo bajo la identidad exclusiva de tu club.
    </p>

    <table>
      <thead>
        <tr>
          <th style="width:19%;">Plataforma</th>
          <th style="width:15%;">Cuota Mensual</th>
          <th style="width:13%;">Alta / Setup</th>
          <th style="width:18%;">App Marca Propia</th>
          <th style="width:35%;">Alcance frente a nuestra suite</th>
        </tr>
      </thead>
      <tbody>
        ${marketRowsHtml}
      </tbody>
    </table>

    <div class="page-footer">
      <span>FITNESSDREAMS OS · DOSSIER COMERCIAL PARA GIMNASIOS</span>
      <span>PÁGINA 3 / 4</span>
    </div>
  </section>

  <!-- PÁGINA 4: MODELOS DE CONTRATACIÓN Y CIERRE COMERCIAL -->
  <section class="page">
    <div class="page-header">
      <img src="${logoNavbar}" alt="FitnessDreams Benidorm" class="header-logo" />
      <div class="header-meta">
        <strong>03 · PLANES DE CONTRATACIÓN</strong>
        ELIGE LA MODALIDAD IDEAL PARA TU CLUB
      </div>
    </div>

    <div class="sec-kicker">BLOQUE 04 · MODALIDADES FLEXIBLES PARA CADA GIMNASIO</div>
    <h2 class="sec-title">Tres formas claras de implantar la plataforma en tu club</h2>
    <p class="sec-lead">
      Elige entre suscripción mensual todo incluido (con actualizaciones y cambios menores cubiertos cada mes), licencia de pago único sin mensualidades o nuestra modalidad híbrida llave en mano.
    </p>

    <div class="models-grid">
      ${modelsHtml}
    </div>

    <div class="panel accent" style="margin-bottom:10px;">
      <div class="panel-tag">QUÉ INCLUYE LA PERSONALIZACIÓN PARA TU GIMNASIO</div>
      <h3>Entrega llave en mano lista para abrir puertas</h3>
      <p>
        Configuramos tu logotipo, paleta de colores corporativos, mapa de zonas del club, tarifas y cuotas, perfiles de entrenadores, alta del TPV fiscal y formación completa para tu equipo de recepción y dirección.
      </p>
    </div>

    <div class="closing-banner">
      <img src="${toroOficinista}" alt="Toro Oficinista FitnessDreams OS" class="closing-avatar" />
      <div>
        <div class="panel-tag">DEMUESTRA LA DIFERENCIA EN TU CLUB</div>
        <h3 style="margin:0 0 6px 0;font-size:13.5px;color:#FFFFFF;">
          Probado en un gimnasio real · Listo para transformar la gestión y experiencia de tus socios
        </h3>
        <p style="margin:0;font-size:9.8px;line-height:1.5;color:#CBD5E1;">
          Solicita una demostración en vivo de 20 minutos donde verás las <strong style="color:#00A8FF;">6 aplicaciones funcionando en tiempo real</strong>: apertura de torno QR, control de aforo, emisión de facturas A4, Cierre de Caja Z, apps de entrenadores y experiencia completa del socio.
        </p>
      </div>
    </div>

    <div class="page-footer">
      <span>FITNESSDREAMS OS · SUITE MARCA PROPIA PARA GIMNASIOS · ESPAÑA</span>
      <span>PÁGINA 4 / 4</span>
    </div>
  </section>
</body>
</html>`;
}

export const buildExecutiveDossierHtml = buildCommercialClientDossierHtml;
