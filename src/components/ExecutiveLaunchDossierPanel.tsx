import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  BadgeCheck,
  BarChart3,
  BellRing,
  Briefcase,
  Building2,
  CalendarCheck2,
  CheckCircle2,
  DoorOpen,
  Download,
  Dumbbell,
  FileDown,
  FileText,
  Flame,
  KeyRound,
  Lock,
  Map as MapIcon,
  MessageSquare,
  PlayCircle,
  Printer,
  QrCode,
  Receipt,
  RefreshCw,
  Rocket,
  Server,
  Shield,
  ShieldCheck,
  SlidersHorizontal,
  Smartphone,
  Star,
  Store,
  Swords,
  Tablet,
  Trophy,
  Users,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import {
  COMMERCIAL_MODELS,
  DOSSIER_BRAND_ASSETS,
  LAUNCH_BUDGET_ROWS,
  RELIABILITY_GUARANTEES,
  RELIABILITY_SCALING_TIERS,
  SPAIN_MARKET_BENCHMARK,
  STITCH_MEDIA_PACK,
  STORE_LAUNCH_STEPS,
  buildCommercialClientDossierHtml,
  buildInternalLaunchDossierHtml,
  calculateCommercialSimulation,
  formatEurInt,
  resolveImageToDataUrl,
  type CommercialModelId,
  type DossierAudienceMode,
} from '../utils/executiveDossierExport';
import { printHtmlDocument } from '../utils/invoiceTemplate';
import { downloadHighQualityJpg, downloadTextBlob } from '../utils/logoBenidormVectorExport';
import ReadingMorphCard, {
  type ReadingScene,
  type ReadingStat,
} from './ui/reading-morph-card';

interface ExecutiveLaunchDossierPanelProps {
  embedded?: boolean;
  initialMode?: DossierAudienceMode;
  onClose?: () => void;
}

const PROOF_MAP_URL = '/assets/dossier/stitch-proof-map.png';
const PROOF_VINYL_URL = '/assets/dossier/stitch-proof-vinyl.png';

const COMMERCIAL_MORPH_SCENES: ReadingScene[] = [
  {
    src: DOSSIER_BRAND_ASSETS.toroHeroUrl,
    alt: 'Toro Socio — App de Socios, Pase QR y Comunidad Gym Bro',
    caption: 'Toro Socio · App Móvil',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroOficinistaUrl,
    alt: 'Toro Oficinista — App de Dirección, Recepción y TPV',
    caption: 'Toro Oficinista · Dirección y TPV',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroActionUrl,
    alt: 'Toro Coach — App de Coaches de Sala y Musculación',
    caption: 'Toro Coach · Musculación',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroJiujitsuUrl,
    alt: 'Toro Jiu-Jitsu — App Exclusiva de Tatami y Alumnos',
    caption: 'Toro Jiu-Jitsu · Tatami',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroBoxeoUrl,
    alt: 'Toro Boxeador — App Exclusiva de Boxeo y Ring',
    caption: 'Toro Boxeador · Ring',
    objectPosition: '50% 18%',
  },
];

const COMMERCIAL_MORPH_STATS: ReadingStat[] = [
  { value: '6 Apps', label: 'Conectadas' },
  { value: '12 ms', label: 'Torno QR' },
  { value: '100%', label: 'Tu Marca' },
  { value: 'Benidorm', label: 'Club Real', restOnly: true },
];

const INTERNAL_MORPH_SCENES: ReadingScene[] = [
  {
    src: DOSSIER_BRAND_ASSETS.toroOficinistaUrl,
    alt: 'Toro Oficinista — Control Interno Dirección FitnessDreams',
    caption: 'Toro Oficinista · Dirección',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroHeroUrl,
    alt: 'Toro Socio — App de Socios en Google Play y App Store',
    caption: 'Toro Socio · Tiendas Febrero',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroActionUrl,
    alt: 'Toro Coach — Entrenadores de Sala',
    caption: 'Toro Coach · Sala',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroJiujitsuUrl,
    alt: 'Toro Jiu-Jitsu — Disciplina Jiu-Jitsu',
    caption: 'Toro Jiu-Jitsu · Tatami',
    objectPosition: '50% 18%',
  },
  {
    src: DOSSIER_BRAND_ASSETS.toroBoxeoUrl,
    alt: 'Toro Boxeador — Disciplina Boxeo',
    caption: 'Toro Boxeador · Ring',
    objectPosition: '50% 18%',
  },
];

const INTERNAL_MORPH_STATS: ReadingStat[] = [
  { value: '~127 €', label: 'Software' },
  { value: '25-35 €', label: 'Nube/mes' },
  { value: '>85%', label: 'Margen' },
  { value: 'Enero', label: 'Apertura', restOnly: true },
];

export const ExecutiveLaunchDossierPanel: React.FC<ExecutiveLaunchDossierPanelProps> = ({
  embedded = false,
  initialMode = 'interno',
  onClose,
}) => {
  const [activeDossier, setActiveDossier] = useState<DossierAudienceMode>(initialMode);
  const [proofView, setProofView] = useState<'map' | 'vinyl'>('map');
  const [deployTab, setDeployTab] = useState<'pwa' | 'stores'>('pwa');
  const [selectedModelId, setSelectedModelId] = useState<CommercialModelId>('saas-mensual');
  const [simulatedClubs, setSimulatedClubs] = useState<number>(10);
  const [exportBusy, setExportBusy] = useState<'pdf' | 'html' | null>(null);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

  // Demo Request Modal State (Dossier Comercial)
  const [demoModalOpen, setDemoModalOpen] = useState<boolean>(false);
  const [demoPlanInterest, setDemoPlanInterest] = useState<string>(
    'Opción B — Suscripción Mensual Todo Incluido (Con tu Marca)',
  );
  const [demoClubName, setDemoClubName] = useState<string>('');
  const [demoContact, setDemoContact] = useState<string>('');
  const [demoSubmitted, setDemoSubmitted] = useState<boolean>(false);
  const [demoError, setDemoError] = useState<string | null>(null);

  const activeSim = useMemo(
    () => calculateCommercialSimulation(selectedModelId, simulatedClubs),
    [selectedModelId, simulatedClubs],
  );

  const allModelSims = useMemo(
    () =>
      COMMERCIAL_MODELS.map((model) => ({
        model,
        sim: calculateCommercialSimulation(model.id, simulatedClubs),
      })),
    [simulatedClubs],
  );

  const presetScenarios = useMemo(
    () => [
      { clubs: 5, sim: calculateCommercialSimulation('saas-mensual', 5) },
      { clubs: 10, sim: calculateCommercialSimulation('saas-mensual', 10) },
      { clubs: 25, sim: calculateCommercialSimulation('saas-mensual', 25) },
    ],
    [],
  );

  const openDemoModal = (planLabel?: string) => {
    if (planLabel) setDemoPlanInterest(planLabel);
    setDemoSubmitted(false);
    setDemoError(null);
    setDemoModalOpen(true);
  };

  const handleDemoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!demoClubName.trim() || !demoContact.trim()) {
      setDemoError('Indica el nombre del club y un teléfono o email de contacto.');
      return;
    }
    setDemoError(null);
    setDemoSubmitted(true);
  };

  const buildEmbeddedDossierHtml = async (mode: DossierAudienceMode): Promise<string> => {
    const [
      logoFullSrc,
      logoNavbarSrc,
      toroHeroSrc,
      toroOficinistaSrc,
      toroCoachSrc,
      toroJiujitsuSrc,
      toroBoxeoSrc,
    ] = await Promise.all([
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.logoFullUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.logoNavbarUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroHeroUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroOficinistaUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroActionUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroJiujitsuUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroBoxeoUrl),
    ]);

    const payload = {
      simulatedClubs,
      selectedModelId,
      logoFullSrc,
      logoNavbarSrc,
      toroHeroSrc,
      toroOficinistaSrc,
      toroActionSrc: toroCoachSrc,
      toroJiujitsuSrc,
      toroBoxeoSrc,
    };

    return mode === 'interno'
      ? buildInternalLaunchDossierHtml(payload)
      : buildCommercialClientDossierHtml(payload);
  };

  const handlePrintPdf = async (mode: DossierAudienceMode = activeDossier) => {
    if (exportBusy) return;
    setExportBusy('pdf');
    setExportFeedback(null);
    try {
      const html = await buildEmbeddedDossierHtml(mode);
      printHtmlDocument(html);
      setExportFeedback(
        mode === 'interno'
          ? 'Dossier Interno Dirección preparado para PDF (A4). Selecciona "Guardar como PDF" con gráficos de fondo activados.'
          : 'Dossier Comercial para Gimnasios preparado para PDF (A4) 100% limpio para enviar a clientes.',
      );
    } catch {
      setExportFeedback('No se pudo preparar la impresión PDF en este navegador.');
    } finally {
      setExportBusy(null);
    }
  };

  const handleDownloadHtml = async (mode: DossierAudienceMode = activeDossier) => {
    if (exportBusy) return;
    setExportBusy('html');
    setExportFeedback(null);
    try {
      const html = await buildEmbeddedDossierHtml(mode);
      const filename =
        mode === 'interno'
          ? `Dossier-Interno-Direccion-FitnessDreams-${simulatedClubs}-clubes.html`
          : 'Dossier-Comercial-FitnessDreams-OS-Gimnasios.html';
      downloadTextBlob(html, 'text/html;charset=utf-8', filename);
      setExportFeedback(
        mode === 'interno'
          ? `Descargado ${filename} (con presupuesto enero, escalado de fiabilidad y calculadora).`
          : `Descargado ${filename} (versión comercial limpia con los 5 Toros lista para entregar a otros gimnasios).`,
      );
    } catch {
      setExportFeedback('No se pudo generar el archivo HTML descargable.');
    } finally {
      setExportBusy(null);
    }
  };

  const handleDownloadPackAsset = async (
    id: string,
    url: string,
    filename: string,
    title: string,
  ) => {
    if (busyAssetId) return;
    setBusyAssetId(id);
    setExportFeedback(null);
    try {
      await downloadHighQualityJpg(url, filename);
      setExportFeedback(`Imagen "${title}" descargada en alta calidad.`);
    } catch {
      setExportFeedback(`No se pudo descargar "${title}".`);
    } finally {
      setBusyAssetId(null);
    }
  };

  const scrollToSection = (sectionId: string) => {
    const el = document.getElementById(sectionId);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div
      className={`dossier-typography bg-[#06080D] text-[#CBD5E1] antialiased selection:bg-[#00A8FF] selection:text-[#001D32] ${
        embedded ? 'overflow-hidden rounded-2xl border border-white/10' : 'min-h-screen'
      }`}
    >
      {/* SELECTOR PRINCIPAL DE LOS 2 DOSSIERS INDEPENDIENTES */}
      <div className="border-b border-white/10 bg-[#0A0F18] p-4 sm:p-6">
        <div className="mx-auto max-w-7xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              {onClose && (
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#131C25] px-3 py-2 text-xs font-bold text-white transition hover:border-[#00A8FF]/60 cursor-pointer"
                >
                  <ArrowLeft className="h-3.5 w-3.5 text-[#00A8FF]" />
                  <span>Volver</span>
                </button>
              )}
              <div>
                <p className="text-[11px] font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                  Centro Documental de Dirección · 2 Dossiers Separados
                </p>
                <h2 className="font-dossier-display text-lg font-extrabold text-white sm:text-xl">
                  Elige qué documento ver o descargar (PDF A4 y HTML Offline)
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void handleDownloadHtml(activeDossier)}
                disabled={exportBusy !== null}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#28313B] bg-[#131C25] px-3.5 py-2.5 text-xs font-bold tracking-wide text-white uppercase transition hover:border-[#00A8FF]/60 disabled:opacity-50 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5 text-[#00A8FF]" />
                <span>
                  {exportBusy === 'html'
                    ? 'Generando...'
                    : activeDossier === 'interno'
                      ? 'Descargar HTML Interno'
                      : 'Descargar HTML Clientes'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => void handlePrintPdf(activeDossier)}
                disabled={exportBusy !== null}
                className={`inline-flex items-center justify-center gap-1.5 rounded-lg px-4 py-2.5 text-xs font-extrabold tracking-wide uppercase transition disabled:opacity-50 cursor-pointer ${
                  activeDossier === 'interno'
                    ? 'bg-[#FBBF24] text-[#261A00] hover:bg-[#FCD34D]'
                    : 'bg-[#00A8FF] text-[#001D32] hover:bg-[#38BDF8]'
                }`}
              >
                <Printer className="h-3.5 w-3.5" />
                <span>
                  {exportBusy === 'pdf'
                    ? 'Preparando PDF...'
                    : activeDossier === 'interno'
                      ? 'Imprimir / PDF Interno'
                      : 'Imprimir / PDF Clientes'}
                </span>
              </button>
            </div>
          </div>

          {/* Dos tarjetas-pestaña para separar completamente Dirección vs Clientes */}
          <div role="tablist" aria-label="Selector de Dossier" className="grid gap-3 md:grid-cols-2">
            <button
              type="button"
              role="tab"
              aria-selected={activeDossier === 'interno'}
              onClick={() => {
                setActiveDossier('interno');
                setExportFeedback(null);
              }}
              className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                activeDossier === 'interno'
                  ? 'border-[#FBBF24] bg-[#402D00]/35 shadow-[0_0_30px_-12px_rgba(251,191,36,0.45)]'
                  : 'border-white/10 bg-[#0D121B] hover:border-white/25'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  activeDossier === 'interno'
                    ? 'bg-[#FBBF24] text-[#261A00]'
                    : 'bg-[#131C25] text-[#FBBF24]'
                }`}
              >
                <Lock className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-dossier-display text-sm font-extrabold text-white uppercase">
                    1 · Dossier Interno Dirección
                  </span>
                  <span className="rounded bg-[#FBBF24]/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#FBBF24] uppercase">
                    Uso Exclusivo Interno
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                  Presupuesto exacto para arrancar en enero (dominio, nube, tiendas), garantías de
                  fiabilidad ante muchos usuarios y calculadora de beneficios vendiendo a otros
                  gimnasios.
                </p>
              </div>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={activeDossier === 'comercial'}
              onClick={() => {
                setActiveDossier('comercial');
                setExportFeedback(null);
              }}
              className={`flex items-start gap-3.5 rounded-xl border p-4 text-left transition cursor-pointer ${
                activeDossier === 'comercial'
                  ? 'border-[#00A8FF] bg-[#003352]/40 shadow-[0_0_30px_-12px_rgba(0,168,255,0.45)]'
                  : 'border-white/10 bg-[#0D121B] hover:border-white/25'
              }`}
            >
              <div
                className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg ${
                  activeDossier === 'comercial'
                    ? 'bg-[#00A8FF] text-[#001D32]'
                    : 'bg-[#131C25] text-[#00A8FF]'
                }`}
              >
                <Briefcase className="h-5 w-5" />
              </div>
              <div className="flex-1">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-dossier-display text-sm font-extrabold text-white uppercase">
                    2 · Dossier Comercial para Gimnasios
                  </span>
                  <span className="rounded bg-[#00A8FF]/20 px-2 py-0.5 text-[10px] font-bold tracking-wider text-[#00A8FF] uppercase">
                    Listo para Clientes
                  </span>
                </div>
                <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                  Presentación de venta limpia para entregar o enviar a otros clubes: las 6 apps con
                  los 5 Toros, comparativa España y tarifas de contratación. Sin costes internos.
                </p>
              </div>
            </button>
          </div>

          {exportFeedback && (
            <div
              role="status"
              className="rounded-xl border border-[#00A8FF]/35 bg-[#003352]/75 px-4 py-2.5 text-xs font-medium text-[#CDE5FF]"
            >
              {exportFeedback}
            </div>
          )}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* DOSSIER 1: INTERNO DIRECCIÓN (ENERO, FIABILIDAD Y CALCULADORA)         */}
      {/* ===================================================================== */}
      {activeDossier === 'interno' && (
        <div>
          {/* Barra de navegación interna */}
          <nav
            aria-label="Secciones del dossier interno"
            className="border-b border-white/10 bg-[#0D121B] px-4 py-3 sm:px-6"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                {[
                  { id: 'int-resumen', label: 'Resumen Enero' },
                  { id: 'int-presupuesto', label: 'Presupuesto y Tiendas' },
                  { id: 'int-fiabilidad', label: 'Fiabilidad y Escalado' },
                  { id: 'int-calculadora', label: 'Calculadora Negocio' },
                  { id: 'int-pack', label: 'Imágenes HD' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="text-xs font-bold tracking-wider text-[#CBD5E1] uppercase transition hover:text-[#FBBF24] cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <span className="text-[11px] font-semibold text-[#FBBF24]">
                Confidencial Dirección · NO enviar a clientes externos
              </span>
            </div>
          </nav>

          {/* SECCIÓN INT-1: PORTADA INTERNA */}
          <section id="int-resumen" className="border-b border-white/10">
            <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:py-16">
              <div className="grid grid-cols-1 items-center gap-10 lg:grid-cols-12">
                <div className="flex flex-col gap-5 lg:col-span-7">
                  <div className="flex items-center gap-4">
                    <img
                      src={DOSSIER_BRAND_ASSETS.logoFullUrl}
                      alt="FitnessDreams Benidorm"
                      className="h-14 w-auto rounded-lg border border-white/10 bg-[#0D121B] p-1 object-contain"
                    />
                    <div className="flex flex-col">
                      <span className="text-xs font-bold tracking-[0.15em] text-[#FBBF24] uppercase">
                        Documento Interno de Dirección · Benidorm
                      </span>
                      <span className="text-xs text-[#88929D]">
                        Arranque Enero · Infraestructura Sin Caídas · Rentabilidad Comercial
                      </span>
                    </div>
                  </div>

                  <h1 className="font-dossier-display text-3xl leading-[1.06] font-extrabold tracking-tight text-white uppercase sm:text-5xl">
                    PLAN DE ARRANQUE EN ENERO, FIABILIDAD TOTAL Y RENTABILIDAD
                  </h1>

                  <p className="max-w-2xl text-sm leading-relaxed text-[#CBD5E1] sm:text-base">
                    Desglose real de lo que cuesta poner en marcha la plataforma en enero sin
                    riesgos técnicos, cómo queda blindada para soportar{' '}
                    <strong className="text-white">
                      muchos usuarios y horas punta sin caerse
                    </strong>
                    , los 5 pasos para publicarla en Google Play y App Store, y la calculadora de
                    ingresos al venderla a otros gimnasios.
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => void handlePrintPdf('interno')}
                      disabled={exportBusy !== null}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FBBF24] px-5 py-3 text-xs font-extrabold tracking-wide text-[#261A00] uppercase transition hover:bg-[#FCD34D] disabled:opacity-50 cursor-pointer"
                    >
                      <Printer className="h-4 w-4" />
                      <span>Descargar PDF Interno (A4)</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveDossier('comercial')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#00A8FF]/50 bg-[#0D121B] px-5 py-3 text-xs font-bold tracking-wide text-[#00A8FF] uppercase transition hover:bg-[#003352]/40 cursor-pointer"
                    >
                      <Briefcase className="h-4 w-4" />
                      <span>Cambiar al Dossier para Clientes</span>
                    </button>
                  </div>
                </div>

                <div className="flex flex-col items-center gap-2.5 lg:col-span-5">
                  <ReadingMorphCard
                    title="Plan Dirección"
                    author="Enero · Fiabilidad · Negocio"
                    synopsis="Inversión inicial software de ~127 € y nube profesional auto-escalable (25–35 €/mes hasta 350 socios, escalable a 3.000+ sin caídas). Margen superior al 85% al replicar la suite para otros gimnasios."
                    stats={INTERNAL_MORPH_STATS}
                    scenes={INTERNAL_MORPH_SCENES}
                    resumeLabel="PDF Interno"
                    onResume={() => void handlePrintPdf('interno')}
                    width="100%"
                    height="500px"
                  />
                  <p className="text-center text-[11px] font-medium text-[#88929D]">
                    Pasa el ratón o toca la tarjeta para desplegar la ficha y el carrusel de los 5
                    Toros
                  </p>
                </div>
              </div>

              {/* 4 KPIs Internos */}
              <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <p className="text-[11px] font-bold tracking-wider text-[#88929D] uppercase">
                    Inversión Software Año 1
                  </p>
                  <p className="mt-1 font-dossier-metric text-2xl font-extrabold text-[#00A8FF] tabular-nums">
                    ~127 €
                  </p>
                  <p className="mt-1 text-xs text-[#CBD5E1]">
                    Dominio + Google Play + Apple Store
                  </p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <p className="text-[11px] font-bold tracking-wider text-[#88929D] uppercase">
                    Nube Enero (Hasta 350 socios)
                  </p>
                  <p className="mt-1 font-dossier-metric text-2xl font-extrabold text-white tabular-nums">
                    25 – 35 €/mes
                  </p>
                  <p className="mt-1 text-xs text-[#CBD5E1]">Vercel Pro + Firebase Blaze</p>
                </div>

                <div className="rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <p className="text-[11px] font-bold tracking-wider text-[#88929D] uppercase">
                    Coste por Gimnasio Cliente
                  </p>
                  <p className="mt-1 font-dossier-metric text-2xl font-extrabold text-[#00A8FF] tabular-nums">
                    10 – 25 €/mes
                  </p>
                  <p className="mt-1 text-xs text-[#CBD5E1]">Margen neto superior al 85%</p>
                </div>

                <div className="rounded-2xl border border-[#FBBF24]/45 bg-[#0D121B] p-5">
                  <p className="text-[11px] font-bold tracking-wider text-[#FBBF24] uppercase">
                    Proyección {simulatedClubs} Clubes
                  </p>
                  <p className="mt-1 font-dossier-metric text-2xl font-extrabold text-[#FBBF24] tabular-nums">
                    {formatEurInt(activeSim.year1GrossEur)}
                  </p>
                  <p className="mt-1 text-xs text-[#CBD5E1]">Facturación estimada Año 1</p>
                </div>
              </div>
            </div>
          </section>

          {/* SECCIÓN INT-2: QUÉ TENEMOS QUE GASTAR PARA ARRANCAR EN ENERO + PASOS A TIENDAS */}
          <section id="int-presupuesto" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-14 sm:px-6 lg:py-16">
              <div className="flex max-w-3xl flex-col gap-2">
                <span className="text-xs font-bold tracking-[0.16em] text-[#FBBF24] uppercase">
                  Bloque 01 · Inversión Real para Abrir en Enero
                </span>
                <h2 className="font-dossier-display text-2xl font-extrabold tracking-tight text-white uppercase sm:text-3xl">
                  QUÉ TENEMOS QUE GASTAR PARA PONER EN MARCHA LA APP
                </h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  Arrancamos el 1 de enero al 100% bajo dominio propio con Web App instalable (PWA)
                  para socios, TPV, recepción y lector QR sin depender de esperas de Apple ni
                  Google. En febrero subimos la App de Socios a las tiendas oficiales.
                </p>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D121B]">
                <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                  <thead className="border-b border-white/10 bg-[#131C25] text-[11px] tracking-wider text-[#88929D] uppercase">
                    <tr>
                      <th className="px-5 py-3.5">Concepto</th>
                      <th className="px-5 py-3.5">Cuándo se paga</th>
                      <th className="px-5 py-3.5 text-right">Inversión Inicial</th>
                      <th className="px-5 py-3.5 text-right">Coste Mensual</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {LAUNCH_BUDGET_ROWS.map((row) => (
                      <tr key={row.concept} className="hover:bg-white/[0.02]">
                        <td className="px-5 py-3.5">
                          <p className="text-sm font-bold text-white">{row.concept}</p>
                          <p className="mt-0.5 text-xs text-[#88929D]">{row.notes}</p>
                        </td>
                        <td className="px-5 py-3.5 font-semibold whitespace-nowrap text-[#00A8FF]">
                          {row.phase}
                        </td>
                        <td className="px-5 py-3.5 text-right font-dossier-metric text-sm font-bold whitespace-nowrap text-white tabular-nums">
                          {row.initialEur}
                        </td>
                        <td className="px-5 py-3.5 text-right font-dossier-metric text-sm font-semibold whitespace-nowrap text-[#CBD5E1] tabular-nums">
                          {row.monthlyEur}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-[#00A8FF]/35 bg-[#003352]/25 p-5">
                  <p className="text-[11px] font-bold tracking-wider text-[#00A8FF] uppercase">
                    Total Software + Tiendas (Sin Hardware Nuevo)
                  </p>
                  <p className="mt-1 font-dossier-metric text-2xl font-extrabold text-white tabular-nums">
                    ~127 € inicial · 25 – 45 €/mes
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    Frente a pagar 200–320 €/mes a proveedores externos, el club ahorra más de
                    2.400 €/año y mantiene el control total del sistema.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <p className="text-[11px] font-bold tracking-wider text-[#FBBF24] uppercase">
                    Con Hardware Fijo Entrada + Salida (Opcional)
                  </p>
                  <p className="mt-1 font-dossier-metric text-2xl font-extrabold text-white tabular-nums">
                    ~580 – 1.030 € inicial · 25 – 45 €/mes
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                    Podemos abrir enero usando el lector Tera actual e instalar los 2 lectores fijos
                    con relé de 12V cuando se coloque el torno o puerta definitiva.
                  </p>
                </div>
              </div>

              {/* 5 Pasos Tiendas */}
              <div className="space-y-4">
                <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                  Hoja de ruta en 5 pasos para Google Play y Apple App Store (Febrero)
                </h3>
                <div className="grid gap-3 md:grid-cols-5">
                  {STORE_LAUNCH_STEPS.map((s) => (
                    <div
                      key={s.step}
                      className="rounded-xl border border-white/10 bg-[#0D121B] p-4"
                    >
                      <p className="font-dossier-metric text-lg font-extrabold text-[#00A8FF]">
                        {s.step}
                      </p>
                      <p className="mt-1 text-xs font-bold text-white">{s.title}</p>
                      <p className="mt-1 text-[11px] font-semibold text-[#FBBF24]">{s.timing}</p>
                      <p className="mt-2 text-[11px] leading-relaxed text-[#94A3B8]">{s.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* SECCIÓN INT-3: FIABILIDAD Y ESCALADO ANTE MUCHO USO / MUCHOS USUARIOS */}
          <section id="int-fiabilidad" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-14 sm:px-6 lg:py-16">
              <div className="flex max-w-3xl flex-col gap-2">
                <span className="text-xs font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                  Bloque 02 · Garantía de Fiabilidad en Producción
                </span>
                <h2 className="font-dossier-display text-2xl font-extrabold tracking-tight text-white uppercase sm:text-3xl">
                  CERO CAÍDAS SI HAY MUCHO USO O MILES DE USUARIOS
                </h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  No dependemos de un servidor casero ni de planes gratuitos con topes: pasamos a{' '}
                  <strong className="text-white">Vercel Pro + Firebase Blaze (Google Cloud)</strong>
                  , que amplían automáticamente potencia y base de datos en horas punta (18:00–21:00)
                  sin que tengamos que tocar nada.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                {RELIABILITY_GUARANTEES.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-start gap-4 rounded-2xl border border-white/10 bg-[#0D121B] p-5"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#00A8FF]/15 font-dossier-metric text-sm font-extrabold text-[#00A8FF]">
                      {item.code}
                    </div>
                    <div>
                      <h3 className="font-dossier-display text-base font-bold text-white">
                        {item.title}
                      </h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1]">{item.detail}</p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Tabla escalado real por número de socios */}
              <div className="space-y-3">
                <div className="flex items-center gap-2">
                  <Server className="h-4 w-4 text-[#00A8FF]" />
                  <h3 className="font-dossier-display text-base font-extrabold text-white uppercase">
                    Escalado real de servidores y coste mensual según volumen de socios
                  </h3>
                </div>
                <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D121B]">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#131C25] text-[11px] tracking-wider text-[#88929D] uppercase">
                      <tr>
                        <th className="px-5 py-3.5">Volumen de Socios</th>
                        <th className="px-5 py-3.5">Hosting CDN</th>
                        <th className="px-5 py-3.5 text-right">Firebase Blaze</th>
                        <th className="px-5 py-3.5 text-right">Total Mensual</th>
                        <th className="px-5 py-3.5">Capacidad y Fiabilidad</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {RELIABILITY_SCALING_TIERS.map((tier, idx) => (
                        <tr
                          key={tier.membersRange}
                          className={idx === 0 ? 'bg-[#003352]/35' : 'hover:bg-white/[0.02]'}
                        >
                          <td className="px-5 py-4">
                            <p className="font-dossier-display text-sm font-bold text-white">
                              {tier.membersRange}
                            </p>
                            <p className="text-[11px] text-[#00A8FF]">{tier.stageLabel}</p>
                          </td>
                          <td className="px-5 py-4 font-semibold text-[#CBD5E1]">
                            {tier.vercelPlan}
                          </td>
                          <td className="px-5 py-4 text-right font-dossier-metric font-bold whitespace-nowrap text-white tabular-nums">
                            {tier.firebaseEstimate}
                          </td>
                          <td className="px-5 py-4 text-right font-dossier-metric text-sm font-extrabold whitespace-nowrap text-[#FBBF24] tabular-nums">
                            {tier.totalMonthlyRange}
                          </td>
                          <td className="px-5 py-4 text-xs text-[#CBD5E1]">
                            {tier.capacitySummary}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="flex items-start gap-3.5 rounded-2xl border border-emerald-400/35 bg-emerald-950/25 p-5">
                <Activity className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                <div>
                  <p className="text-xs font-bold tracking-wider text-emerald-300 uppercase">
                    Aislamiento Multi-Club al Vender a Otros Gimnasios
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1]">
                    Cada gimnasio cliente opera en su propia instancia independiente de Firebase y
                    Vercel. Así el tráfico de otro gimnasio nunca afecta al nuestro, el alta se
                    completa en 1–2 días y el coste en nube por club cliente se queda en solo{' '}
                    <strong className="text-white">10–25 €/mes</strong> (margen bruto &gt;85%).
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* SECCIÓN INT-4: CALCULADORA DE RENTABILIDAD AL VENDER A OTROS GIMNASIOS */}
          <section id="int-calculadora" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-14 sm:px-6 lg:py-16">
              <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
                <div className="flex max-w-2xl flex-col gap-2">
                  <span className="text-xs font-bold tracking-[0.16em] text-[#FBBF24] uppercase">
                    Bloque 03 · Calculadora Interna de Comercialización
                  </span>
                  <h2 className="font-dossier-display text-2xl font-extrabold tracking-tight text-white uppercase sm:text-3xl">
                    CUÁNTO GANAMOS SI LO VENDEMOS A OTROS GIMNASIOS
                  </h2>
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">
                    Compara en directo nuestros tres modelos de venta (Pago Único, Suscripción
                    Mensual Todo Incluido e Híbrido) y calcula ingresos mensuales, facturación Año 1
                    y beneficio neto a 3 años descontando el coste real de nube.
                  </p>
                </div>

                {/* Selector rápido 5 / 10 / 25 Clubes */}
                <div className="inline-flex gap-1 self-start rounded-xl border border-white/10 bg-[#0D121B] p-1.5">
                  {[5, 10, 25].map((count) => (
                    <button
                      key={count}
                      type="button"
                      onClick={() => {
                        setSimulatedClubs(count);
                        setSelectedModelId('saas-mensual');
                      }}
                      className={`rounded-lg px-4 py-2 font-dossier-metric text-xs font-bold transition cursor-pointer ${
                        simulatedClubs === count
                          ? 'bg-[#FBBF24] text-[#261A00]'
                          : 'text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      {count} Clubes
                    </button>
                  ))}
                </div>
              </div>

              {/* Tabla 5 / 10 / 25 Clubes */}
              <div className="overflow-x-auto rounded-2xl border border-white/10 bg-[#0D121B]">
                <table className="w-full min-w-[660px] border-collapse text-left">
                  <thead className="border-b border-white/10 bg-[#131C25]">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                        Escenario (Plan Pro Mensual · 219 €/mes)
                      </th>
                      <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                        Ingreso Mensual Fijo
                      </th>
                      <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                        Facturación Año 1
                      </th>
                      <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                        Acumulado 3 Años / Margen
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10">
                    {presetScenarios.map(({ clubs, sim }) => {
                      const isHighlighted = simulatedClubs === clubs;
                      return (
                        <tr
                          key={clubs}
                          onClick={() => {
                            setSimulatedClubs(clubs);
                            setSelectedModelId('saas-mensual');
                          }}
                          className={`cursor-pointer transition-colors ${
                            isHighlighted ? 'bg-[#402D00]/45' : 'hover:bg-white/[0.02]'
                          }`}
                        >
                          <td
                            className={`px-6 py-4 font-dossier-display text-base font-bold ${
                              isHighlighted ? 'text-[#FBBF24]' : 'text-white'
                            }`}
                          >
                            {clubs} Gimnasios
                          </td>
                          <td className="px-6 py-4 font-dossier-metric text-sm font-bold text-white tabular-nums">
                            {formatEurInt(sim.monthlyRecurringEur)}/mes
                          </td>
                          <td className="px-6 py-4 font-dossier-metric text-sm font-semibold text-white tabular-nums">
                            {formatEurInt(sim.year1GrossEur)}
                          </td>
                          <td
                            className={`px-6 py-4 font-dossier-metric text-sm font-bold tabular-nums ${
                              clubs === 5 ? 'text-[#00A8FF]' : 'text-[#FBBF24]'
                            }`}
                          >
                            {formatEurInt(sim.year3GrossEur)} ({sim.grossMarginPct}% margen)
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>

              {/* Simulador Interactivo 1 a 40 clubes */}
              <div className="rounded-2xl border border-[#FBBF24]/35 bg-[#0D121B] p-6 sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
                  <div>
                    <p className="flex items-center gap-2 text-xs font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                      <SlidersHorizontal className="h-3.5 w-3.5" />
                      Simulador Interactivo en Vivo (1 a 40 Clubes)
                    </p>
                    <h3 className="mt-1 font-dossier-display text-xl font-extrabold text-white uppercase">
                      Comparativa real para {simulatedClubs}{' '}
                      {simulatedClubs === 1 ? 'gimnasio cliente' : 'gimnasios clientes'}
                    </h3>
                  </div>

                  <div className="flex w-full max-w-xs flex-col gap-1.5">
                    <div className="flex items-center justify-between text-xs">
                      <label htmlFor="internal-clubs-slider" className="text-[#88929D]">
                        Número de clubes:
                      </label>
                      <span className="font-dossier-metric text-base font-extrabold text-[#FBBF24] tabular-nums">
                        {simulatedClubs} clubes
                      </span>
                    </div>
                    <input
                      id="internal-clubs-slider"
                      type="range"
                      min={1}
                      max={40}
                      step={1}
                      value={simulatedClubs}
                      onChange={(e) => setSimulatedClubs(Number(e.target.value))}
                      className="h-2 w-full cursor-pointer accent-[#FBBF24]"
                    />
                  </div>
                </div>

                <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-4">
                    <p className="text-[11px] tracking-wider text-[#88929D] uppercase">
                      Ingreso Mensual Fijo
                    </p>
                    <p className="mt-1 font-dossier-metric text-xl font-extrabold text-[#00A8FF] tabular-nums">
                      {formatEurInt(activeSim.monthlyRecurringEur)}/mes
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-4">
                    <p className="text-[11px] tracking-wider text-[#88929D] uppercase">
                      Facturación Año 1
                    </p>
                    <p className="mt-1 font-dossier-metric text-xl font-extrabold text-white tabular-nums">
                      {formatEurInt(activeSim.year1GrossEur)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-white/10 bg-[#06080D] p-4">
                    <p className="text-[11px] tracking-wider text-[#88929D] uppercase">
                      Coste Nube Año 1
                    </p>
                    <p className="mt-1 font-dossier-metric text-xl font-extrabold text-[#CBD5E1] tabular-nums">
                      {formatEurInt(activeSim.year1CloudCostEur)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-[#FBBF24]/45 bg-[#402D00]/25 p-4">
                    <p className="text-[11px] tracking-wider text-[#FBBF24] uppercase">
                      Beneficio Neto 3 Años ({activeSim.grossMarginPct}%)
                    </p>
                    <p className="mt-1 font-dossier-metric text-xl font-extrabold text-[#FBBF24] tabular-nums">
                      {formatEurInt(activeSim.year3NetEur)}
                    </p>
                  </div>
                </div>

                <div className="mt-4 overflow-x-auto rounded-xl border border-white/10">
                  <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                    <thead className="border-b border-white/10 bg-[#06080D] tracking-wider text-[#88929D] uppercase">
                      <tr>
                        <th className="px-4 py-3">Modelo ({simulatedClubs} clubes)</th>
                        <th className="px-4 py-3 text-right">Mensual Fijo</th>
                        <th className="px-4 py-3 text-right">Año 1 Bruto</th>
                        <th className="px-4 py-3 text-right">3 Años Neto</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {allModelSims.map(({ model, sim }) => (
                        <tr
                          key={model.id}
                          onClick={() => setSelectedModelId(model.id)}
                          className={`cursor-pointer transition ${
                            selectedModelId === model.id
                              ? 'bg-[#003352]/55 text-white'
                              : 'bg-[#0B1019] text-[#CBD5E1] hover:bg-white/[0.03]'
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-bold text-white">{model.title}</p>
                            <p className="text-[11px] text-[#94A3B8]">
                              {model.setupPriceRange} · {model.monthlyPriceRange}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right font-dossier-metric font-semibold tabular-nums">
                            {formatEurInt(sim.monthlyRecurringEur)}/mes
                          </td>
                          <td className="px-4 py-3 text-right font-dossier-metric font-semibold tabular-nums">
                            {formatEurInt(sim.year1GrossEur)}
                          </td>
                          <td className="px-4 py-3 text-right font-dossier-metric font-extrabold text-[#FBBF24] tabular-nums">
                            {formatEurInt(sim.year3NetEur)} ({sim.grossMarginPct}%)
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* SECCIÓN INT-5: PACK DE IMÁGENES HD */}
          <section id="int-pack" className="px-4 py-12 sm:px-6">
            <div className="mx-auto max-w-7xl">
              <details className="rounded-2xl border border-white/10 bg-[#0D121B] p-6">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-bold text-white">
                  <span className="flex items-center gap-2">
                    <FileText className="h-4 w-4 text-[#00A8FF]" />
                    Pack de Descarga de Imágenes HD (5 Avatares del Toro + Logo Benidorm)
                  </span>
                  <span className="text-xs font-semibold text-[#00A8FF]">Abrir / Cerrar</span>
                </summary>
                <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {STITCH_MEDIA_PACK.map((asset) => (
                    <div
                      key={asset.id}
                      className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#06080D]"
                    >
                      <img
                        src={asset.url}
                        alt={asset.title}
                        className="h-48 w-full object-cover object-top"
                      />
                      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                        <div>
                          <p className="text-[10px] font-bold tracking-wider text-[#00A8FF] uppercase">
                            {asset.role}
                          </p>
                          <p className="mt-0.5 text-sm font-bold text-white">{asset.title}</p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            void handleDownloadPackAsset(
                              asset.id,
                              asset.url,
                              asset.filename,
                              asset.title,
                            )
                          }
                          disabled={busyAssetId !== null}
                          className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0D121B] px-3 py-2 text-xs font-semibold text-white transition hover:border-[#00A8FF] disabled:opacity-50 cursor-pointer"
                        >
                          <Download className="h-3.5 w-3.5 text-[#00A8FF]" />
                          {busyAssetId === asset.id ? 'Descargando...' : 'Descargar JPG HD'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </details>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* DOSSIER 2: COMERCIAL PARA OTROS GIMNASIOS (100% LIMPIO PARA CLIENTES)  */}
      {/* ===================================================================== */}
      {activeDossier === 'comercial' && (
        <div>
          {/* Barra de navegación comercial */}
          <nav
            aria-label="Secciones del dossier comercial"
            className="border-b border-white/10 bg-[#0D121B] px-4 py-3 sm:px-6"
          >
            <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-4 sm:gap-6">
                {[
                  { id: 'com-portada', label: 'Portada' },
                  { id: 'com-ecosistema', label: '6 Apps' },
                  { id: 'com-despliegue', label: 'Despliegue' },
                  { id: 'com-mercado', label: 'Comparativa España' },
                  { id: 'com-planes', label: 'Planes' },
                ].map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToSection(item.id)}
                    className="text-xs font-bold tracking-wider text-[#CBD5E1] uppercase transition hover:text-[#00A8FF] cursor-pointer"
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => openDemoModal()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#00A8FF] px-3.5 py-2 text-xs font-extrabold tracking-wide text-[#001D32] uppercase transition hover:bg-[#38BDF8] cursor-pointer"
              >
                <span>Solicitar Demo</span>
              </button>
            </div>
          </nav>

          {/* SECCIÓN COM-1: PORTADA HERO DE ALTO IMPACTO (60/40) */}
          <section id="com-portada" className="relative border-b border-white/10">
            <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
              <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
                {/* Izquierda 60% */}
                <div className="flex flex-col gap-6 lg:col-span-7">
                  <div className="flex items-center gap-4">
                    <img
                      src={DOSSIER_BRAND_ASSETS.logoFullUrl}
                      alt="FitnessDreams Benidorm"
                      className="h-16 w-auto rounded-lg border border-white/10 bg-[#0D121B] p-1.5 object-contain"
                    />
                    <div className="flex flex-col">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                        Buque Insignia Real · Benidorm
                      </span>
                      <span className="text-xs text-[#88929D]">
                        Dossier Comercial · Suite Marca Propia para Gimnasios
                      </span>
                    </div>
                  </div>

                  <h1 className="font-dossier-display text-4xl leading-[1.04] font-extrabold tracking-tight text-white uppercase sm:text-5xl lg:text-[54px]">
                    EL SISTEMA OPERATIVO COMPLETO PARA GIMNASIOS DEL FUTURO
                  </h1>

                  <p className="max-w-2xl text-base leading-relaxed text-[#CBD5E1] sm:text-lg">
                    Una suite digital todo-en-uno dividida en{' '}
                    <strong className="text-white">
                      6 aplicaciones independientes conectadas en tiempo real
                    </strong>
                    : Dirección y TPV, Socios, Coaches de Sala, Jiu-Jitsu, Boxeo y Kiosco Lector QR.
                    100% personalizable con el logotipo, colores corporativos y avatar propio de tu
                    club.
                  </p>

                  <div className="flex flex-wrap items-center gap-4 pt-2">
                    <button
                      type="button"
                      onClick={() => openDemoModal()}
                      className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A8FF] px-6 py-3.5 text-sm font-extrabold text-[#001D32] shadow-[0_0_40px_-10px_rgba(0,168,255,0.45)] transition hover:bg-[#38BDF8] cursor-pointer"
                    >
                      <PlayCircle className="h-4 w-4" />
                      <span>Solicitar Demostración en Vivo</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => scrollToSection('com-ecosistema')}
                      className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/15 bg-[#0D121B] px-6 py-3.5 text-sm font-bold text-white transition hover:border-[#00A8FF]/60 cursor-pointer"
                    >
                      <span>Explorar Arquitectura (6 Apps)</span>
                    </button>
                  </div>
                </div>

                {/* Derecha 40%: Tarjeta Morph Interactiva con Toro Socio + Carrusel 5 Toros */}
                <div className="flex flex-col items-center gap-2.5 lg:col-span-5">
                  <ReadingMorphCard
                    title="FitnessDreams OS"
                    author="Suite Marca Propia · 6 Apps"
                    synopsis="Ecosistema integral probado en Benidorm: Dirección y TPV con Cierre Z, App de Socios con pase QR, Coaches de sala, Jiu-Jitsu, Boxeo y Kiosco de tornos. 100% adaptable con tu marca y tu propio avatar."
                    stats={COMMERCIAL_MORPH_STATS}
                    scenes={COMMERCIAL_MORPH_SCENES}
                    resumeLabel="Solicitar Demo"
                    onResume={() => openDemoModal()}
                    width="100%"
                    height="520px"
                  />
                  <p className="text-center text-[11px] font-medium text-[#88929D]">
                    Pasa el ratón o toca la tarjeta del Toro Socio para abrir la vista interactiva y
                    recorrer los 5 Toros
                  </p>
                </div>
              </div>

              {/* Franja de 4 métricas comerciales orientadas al club cliente */}
              <div className="mt-14 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <Building2 className="h-7 w-7 shrink-0 text-[#00A8FF]" />
                  <div className="flex flex-col">
                    <span className="font-dossier-metric text-base font-bold text-white tabular-nums">
                      6 Apps
                    </span>
                    <span className="text-xs text-[#CBD5E1]">Conectadas en Tiempo Real</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <BadgeCheck className="h-7 w-7 shrink-0 text-[#00A8FF]" />
                  <div className="flex flex-col">
                    <span className="font-dossier-metric text-base font-bold text-white tabular-nums">
                      100% Tu Marca
                    </span>
                    <span className="text-xs text-[#CBD5E1]">Web, Android e iOS</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-[#0D121B] p-5">
                  <Receipt className="h-7 w-7 shrink-0 text-[#00A8FF]" />
                  <div className="flex flex-col">
                    <span className="font-dossier-metric text-base font-bold text-white tabular-nums">
                      Control Total
                    </span>
                    <span className="text-xs text-[#CBD5E1]">TPV, Tornos QR y Aforo</span>
                  </div>
                </div>

                <div className="flex items-center gap-4 rounded-2xl border border-[#FBBF24]/40 bg-[#0D121B] p-5">
                  <Trophy className="h-7 w-7 shrink-0 text-[#FBBF24]" />
                  <div className="flex flex-col">
                    <span className="font-dossier-metric text-base font-bold text-[#FBBF24] tabular-nums">
                      Retención Gym Bro
                    </span>
                    <span className="text-xs text-[#CBD5E1]">Retos, Puntos e Invitados</span>
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* SECCIÓN COM-2: UN CLUB, 6 APPS ESPECIALIZADAS CON LOS 5 AVATARES DEL TORO */}
          <section id="com-ecosistema" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-12 px-4 py-16 sm:px-6 lg:py-20">
              <div className="grid grid-cols-1 items-end gap-6 lg:grid-cols-12">
                <div className="flex flex-col gap-3 lg:col-span-8">
                  <span className="text-xs font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                    Arquitectura Multifunción
                  </span>
                  <h2 className="font-dossier-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                    UN CLUB, 6 APPS ESPECIALIZADAS
                  </h2>
                </div>
                <div className="lg:col-span-4">
                  <p className="text-sm leading-relaxed text-[#CBD5E1]">
                    Dividir el sistema en aplicaciones independientes para cada rol multiplica la
                    velocidad del equipo, evita distracciones y elimina el caos de los programas
                    antiguos de gimnasio.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
                {/* 01 · Toro Oficinista */}
                <article className="flex h-full flex-col gap-6 rounded-2xl border border-[#00A8FF]/35 bg-[#0D121B] p-6 shadow-[0_0_40px_-14px_rgba(0,168,255,0.28)] lg:col-span-7 lg:p-8">
                  <div className="grid grid-cols-1 items-center gap-6 sm:grid-cols-12">
                    <div className="sm:col-span-4">
                      <img
                        src={DOSSIER_BRAND_ASSETS.toroOficinistaUrl}
                        alt="Toro Oficinista — App de Dirección, Recepción y TPV"
                        className="aspect-square w-full rounded-xl border border-[#00A8FF]/40 object-cover object-top"
                      />
                    </div>
                    <header className="flex flex-col gap-2 sm:col-span-8">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                        01 · Toro Oficinista
                      </span>
                      <h3 className="font-dossier-display text-2xl font-extrabold text-white uppercase">
                        App de Dirección, Recepción y TPV
                      </h3>
                      <p className="text-sm text-[#CBD5E1]">
                        El centro de mando financiero y operativo del club en tiempo real.
                      </p>
                    </header>
                  </div>

                  <ul className="grid grid-cols-1 gap-4 border-t border-white/10 pt-4 sm:grid-cols-2">
                    <li className="flex items-start gap-3">
                      <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">CRM completo de socios:</strong> altas
                        rápidas, foto desde móvil por QR, estados de cuota y bloqueo/desbloqueo de
                        acceso al instante.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <Receipt className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">TPV integrado y contabilidad real:</strong>{' '}
                        efectivo/tarjeta, tickets térmicos, facturas oficiales A4 legales y Cierre
                        de Caja Z diario automático.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <BarChart3 className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">Aforo y horas críticas:</strong> registro
                        exacto de entradas y salidas para ver cuántas personas hay dentro y
                        planificar turnos en franjas pico.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">Operativa integral:</strong> taquillas,
                        fichaje QR del personal, tablón de anuncios, buzón de sugerencias y estudio
                        propio de vinilos y cartelería QR.
                      </span>
                    </li>
                  </ul>
                </article>

                {/* 02 · Toro Socio */}
                <article className="flex h-full flex-col gap-6 rounded-2xl border border-white/10 bg-[#0D121B] p-6 lg:col-span-5 lg:p-8">
                  <div className="flex items-center gap-5">
                    <img
                      src={DOSSIER_BRAND_ASSETS.toroHeroUrl}
                      alt="Toro Socio — App de Socios y Comunidad"
                      className="h-24 w-24 shrink-0 rounded-xl border border-[#00A8FF]/40 object-cover object-top"
                    />
                    <header className="flex flex-col gap-1">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                        02 · Toro Socio
                      </span>
                      <h3 className="font-dossier-display text-2xl font-extrabold text-white uppercase">
                        App de Socios
                      </h3>
                      <p className="text-xs text-[#88929D]">Experiencia móvil iOS &amp; Android</p>
                    </header>
                  </div>

                  <ul className="flex flex-col gap-3.5 border-t border-white/10 pt-4">
                    <li className="flex items-start gap-3">
                      <QrCode className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">Pase QR dinámico personal</strong> para abrir
                        puertas y tornos de entrada y salida.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <MapIcon className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">Mapa interactivo de salas</strong> con vídeo
                        tour, catálogo de máquinas y seguimiento de entrenamientos.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <CalendarCheck2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">Autogestión total:</strong> reserva de clases
                        colectivas, historial de pagos, facturas descargables y taquillas.
                      </span>
                    </li>
                    <li className="flex items-start gap-3">
                      <Trophy className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        <strong className="text-white">Gamificación &ldquo;Gym Bro&rdquo;:</strong>{' '}
                        retos entre socios, puntos canjeables, pases de invitado y chat directo con
                        entrenadores.
                      </span>
                    </li>
                  </ul>
                </article>

                {/* 03 · Toro Coach */}
                <article className="flex h-full flex-col gap-5 rounded-2xl border border-white/10 bg-[#0D121B] p-6 lg:col-span-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={DOSSIER_BRAND_ASSETS.toroActionUrl}
                      alt="Toro Coach — App de Coaches de Musculación"
                      className="h-20 w-20 shrink-0 rounded-xl border border-[#00A8FF]/30 object-cover object-top"
                    />
                    <header className="flex flex-col gap-1">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                        03 · Toro Coach
                      </span>
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        App Coaches de Sala
                      </h3>
                    </header>
                  </div>
                  <ul className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
                    <li className="flex items-start gap-2.5">
                      <Dumbbell className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        Creación y envío de rutinas personalizadas directas al móvil del socio.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        Seguimiento de marcas, sesiones completadas y chat privado 1 a 1 con sus
                        clientes.
                      </span>
                    </li>
                  </ul>
                </article>

                {/* 04 · Toro Jiu-Jitsu */}
                <article className="flex h-full flex-col gap-5 rounded-2xl border border-white/10 bg-[#0D121B] p-6 lg:col-span-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={DOSSIER_BRAND_ASSETS.toroJiujitsuUrl}
                      alt="Toro Jiu-Jitsu — App Independiente de Jiu-Jitsu"
                      className="h-20 w-20 shrink-0 rounded-xl border border-[#00A8FF]/30 object-cover object-top"
                    />
                    <header className="flex flex-col gap-1">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                        04 · Toro Jiu-Jitsu
                      </span>
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        App Exclusiva Jiu-Jitsu
                      </h3>
                    </header>
                  </div>
                  <ul className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
                    <li className="flex items-start gap-2.5">
                      <Swords className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        Espacio independiente para el instructor: control de clases y tatami en
                        tiempo real.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <Users className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        Listado de alumnos de la disciplina, horarios y comunicación directa con el
                        grupo.
                      </span>
                    </li>
                  </ul>
                </article>

                {/* 05 · Toro Boxeador */}
                <article className="flex h-full flex-col gap-5 rounded-2xl border border-white/10 bg-[#0D121B] p-6 lg:col-span-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={DOSSIER_BRAND_ASSETS.toroBoxeoUrl}
                      alt="Toro Boxeador — App Independiente de Boxeo"
                      className="h-20 w-20 shrink-0 rounded-xl border border-[#00A8FF]/30 object-cover object-top"
                    />
                    <header className="flex flex-col gap-1">
                      <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                        05 · Toro Boxeador
                      </span>
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        App Exclusiva Boxeo
                      </h3>
                    </header>
                  </div>
                  <ul className="flex flex-col gap-2.5 border-t border-white/10 pt-3">
                    <li className="flex items-start gap-2.5">
                      <Flame className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        Gestión de plazas, entrenamientos técnicos y físicos específicos de ring.
                      </span>
                    </li>
                    <li className="flex items-start gap-2.5">
                      <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                      <span className="text-xs leading-relaxed text-[#CBD5E1]">
                        Comunidad del ring y seguimiento individualizado de la evolución de alumnos.
                      </span>
                    </li>
                  </ul>
                </article>

                {/* 06 · Kiosco Lector QR + Implementación Real Benidorm */}
                <article className="rounded-2xl border border-white/10 bg-[#0D121B] p-6 lg:col-span-12 lg:p-8">
                  <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                    <div className="flex flex-col gap-4 lg:col-span-7">
                      <div className="flex items-center gap-2.5">
                        <DoorOpen className="h-6 w-6 text-[#00A8FF]" />
                        <span className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                          06 · Control de Accesos Hardware
                        </span>
                      </div>
                      <h3 className="font-dossier-display text-2xl font-extrabold text-white uppercase">
                        App Kiosco Lector QR de Puertas y Tornos (Entrada / Salida)
                      </h3>
                      <div className="grid grid-cols-1 gap-4 pt-2 sm:grid-cols-2">
                        <div className="flex items-start gap-3">
                          <Tablet className="mt-0.5 h-5 w-5 shrink-0 text-[#00A8FF]" />
                          <span className="text-xs leading-relaxed text-[#CBD5E1]">
                            Funciona en cualquier tablet o PC con lector óptico fijo o inalámbrico.
                          </span>
                        </div>
                        <div className="flex items-start gap-3">
                          <Zap className="mt-0.5 h-5 w-5 shrink-0 text-[#00A8FF]" />
                          <span className="text-xs leading-relaxed text-[#CBD5E1]">
                            Valida acceso en milisegundos, frena impagos automáticamente, diferencia
                            entrada y salida para aforo real y acciona el relé de apertura del
                            torno/puerta.
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-col gap-3 rounded-xl border border-white/10 bg-[#131C25] p-4 lg:col-span-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold tracking-wider text-white uppercase">
                          Implementación Real · Benidorm
                        </span>
                        <div className="inline-flex gap-1 rounded-lg border border-white/10 bg-[#06080D] p-1">
                          <button
                            type="button"
                            onClick={() => setProofView('map')}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              proofView === 'map'
                                ? 'bg-[#00A8FF] text-[#001D32]'
                                : 'text-[#CBD5E1] hover:text-white'
                            }`}
                          >
                            Mapa Club
                          </button>
                          <button
                            type="button"
                            onClick={() => setProofView('vinyl')}
                            className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                              proofView === 'vinyl'
                                ? 'bg-[#00A8FF] text-[#001D32]'
                                : 'text-[#CBD5E1] hover:text-white'
                            }`}
                          >
                            Vinilo QR
                          </button>
                        </div>
                      </div>
                      <div className="overflow-hidden rounded-lg border border-white/10 bg-[#06080D]">
                        <img
                          src={proofView === 'map' ? PROOF_MAP_URL : PROOF_VINYL_URL}
                          alt={
                            proofView === 'map'
                              ? 'Mapa Oficial FitnessDreams Benidorm'
                              : 'Vinilo QR Oficial FitnessDreams Benidorm'
                          }
                          className="h-56 w-full bg-[#06080D] object-contain"
                        />
                      </div>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </section>

          {/* SECCIÓN COM-3: DESPLIEGUE SIN FRICCIONES (SIN PRESUPUESTO INTERNO) */}
          <section id="com-despliegue" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-16 sm:px-6 lg:py-20">
              <div className="flex max-w-2xl flex-col gap-3">
                <span className="text-xs font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                  Ventaja Tecnológica
                </span>
                <h2 className="font-dossier-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                  DESPLIEGUE SIN FRICCIONES: WEB PWA + TIENDAS OFICIALES
                </h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  Arranca desde el Día 1 con la imagen de tu gimnasio y escala con la publicación
                  oficial en Google Play y App Store bajo tu marca propia.
                </p>
              </div>

              <div className="flex flex-col gap-6">
                <div className="inline-flex flex-wrap gap-1 self-start rounded-xl border border-white/10 bg-[#0D121B] p-1.5">
                  <button
                    type="button"
                    onClick={() => setDeployTab('pwa')}
                    className={`rounded-lg px-5 py-2.5 text-xs font-extrabold tracking-wide uppercase transition cursor-pointer ${
                      deployTab === 'pwa'
                        ? 'bg-[#00A8FF] text-[#001D32]'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    Día 1 · Arranque Web PWA
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeployTab('stores')}
                    className={`rounded-lg px-5 py-2.5 text-xs font-extrabold tracking-wide uppercase transition cursor-pointer ${
                      deployTab === 'stores'
                        ? 'bg-[#00A8FF] text-[#001D32]'
                        : 'text-[#CBD5E1] hover:text-white'
                    }`}
                  >
                    Google Play y App Store Oficial
                  </button>
                </div>

                {deployTab === 'pwa' ? (
                  <div className="grid grid-cols-1 gap-6 rounded-2xl border border-white/10 bg-[#0D121B] p-8 md:grid-cols-3">
                    <div className="flex flex-col gap-2.5">
                      <Rocket className="h-7 w-7 text-[#00A8FF]" />
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        Dominio Propio del Club
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">
                        Despliegue inmediato desde el Día 1 con la URL corporativa de tu gimnasio.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      <Smartphone className="h-7 w-7 text-[#00A8FF]" />
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        Instalable en iOS y Android
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">
                        Tus socios añaden la app a su pantalla de inicio en segundos con tu icono
                        oficial.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      <RefreshCw className="h-7 w-7 text-[#00A8FF]" />
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        Actualizaciones al Segundo
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">
                        Mejoras, tarifas y nuevos horarios en vivo al instante sin esperar
                        revisiones.
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-6 rounded-2xl border border-white/10 bg-[#0D121B] p-8 md:grid-cols-3">
                    <div className="flex flex-col gap-2.5">
                      <Store className="h-7 w-7 text-[#00A8FF]" />
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        App de Socios Publicada
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">
                        Presencia oficial en Google Play y Apple App Store con el nombre y logo de
                        tu club.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      <Shield className="h-7 w-7 text-[#00A8FF]" />
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        Entorno Privado Seguro
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">
                        Dirección, TPV, Lector QR y Coaches operan en entorno privado restringido
                        solo para tu equipo.
                      </p>
                    </div>
                    <div className="flex flex-col gap-2.5">
                      <BellRing className="h-7 w-7 text-[#00A8FF]" />
                      <h3 className="font-dossier-display text-lg font-extrabold text-white uppercase">
                        Notificaciones Push Nativas
                      </h3>
                      <p className="text-sm leading-relaxed text-[#CBD5E1]">
                        Avisos de clases, renovaciones y retos directamente en la pantalla de
                        bloqueo del socio.
                      </p>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* SECCIÓN COM-4: ESTUDIO DE MERCADO EN ESPAÑA */}
          <section id="com-mercado" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 py-16 sm:px-6 lg:py-20">
              <div className="flex max-w-3xl flex-col gap-3">
                <span className="text-xs font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                  Posicionamiento Competitivo · Sector Fitness España
                </span>
                <h2 className="font-dossier-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                  COMPARATIVA DE MERCADO EN ESPAÑA
                </h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  Más potencia operativa, identidad 100% personalizada y menor cuota mensual frente
                  a las plataformas tradicionales de gestión deportiva.
                </p>
              </div>

              <div className="w-full overflow-x-auto">
                <div className="w-full overflow-hidden rounded-2xl border border-white/10 bg-[#0D121B]">
                  <table className="w-full min-w-[680px] border-collapse text-left">
                    <thead className="border-b border-white/10 bg-[#131C25]">
                      <tr>
                        <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                          Plataforma
                        </th>
                        <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                          Cuota Mensual
                        </th>
                        <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                          App Marca Propia
                        </th>
                        <th className="px-6 py-4 text-xs font-bold tracking-wider text-[#88929D] uppercase">
                          Alcance y Diferencial
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10">
                      {SPAIN_MARKET_BENCHMARK.map((row) => (
                        <tr
                          key={row.brand}
                          className={
                            row.isOurs
                              ? 'border-t border-[#00A8FF]/50 bg-[#003352]/45'
                              : 'hover:bg-white/[0.02]'
                          }
                        >
                          <td
                            className={`px-6 py-4 font-dossier-display text-base font-bold ${
                              row.isOurs ? 'text-[#00A8FF] uppercase' : 'text-white'
                            }`}
                          >
                            {row.brand}
                          </td>
                          <td className="px-6 py-4 font-dossier-metric text-sm font-semibold text-white tabular-nums">
                            {row.monthlyPrice}
                          </td>
                          <td className="px-6 py-4 text-sm text-[#CBD5E1]">{row.whiteLabelApp}</td>
                          <td
                            className={`px-6 py-4 text-sm ${
                              row.isOurs ? 'font-medium text-white' : 'text-[#88929D]'
                            }`}
                          >
                            {row.weaknessOrEdge}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </section>

          {/* SECCIÓN COM-5: PLANES DE CONTRATACIÓN (LIMPIOS PARA EL GIMNASIO CLIENTE) */}
          <section id="com-planes" className="border-b border-white/10">
            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-4 py-16 sm:px-6 lg:py-20">
              <div className="flex max-w-2xl flex-col gap-3">
                <span className="text-xs font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                  Modalidades de Contratación
                </span>
                <h2 className="font-dossier-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                  ELIGE EL MODELO IDEAL PARA TU GIMNASIO
                </h2>
                <p className="text-sm leading-relaxed text-[#CBD5E1]">
                  Tres modalidades claras y transparentes para implantar el ecosistema completo con
                  la marca y el diseño propio de tu club.
                </p>
              </div>

              <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
                {/* OPCIÓN A */}
                <article className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-white/10 bg-[#0D121B] p-7">
                  <div className="flex flex-col gap-4">
                    <header className="flex flex-col gap-1">
                      <span className="text-xs font-bold tracking-wider text-[#88929D] uppercase">
                        Opción A · Sin cuota mensual
                      </span>
                      <h3 className="font-dossier-display text-2xl font-extrabold text-white uppercase">
                        Licencia Pago Único
                      </h3>
                    </header>
                    <div className="border-y border-white/10 py-3">
                      <p className="font-dossier-metric text-2xl font-bold text-white tabular-nums">
                        3.500 € – 6.900 €
                      </p>
                      <p className="mt-1 text-xs text-[#88929D]">
                        Pago único según PWA o Tiendas + TPV + Torno
                      </p>
                    </div>
                    <ul className="flex flex-col gap-3">
                      <li className="flex items-start gap-2.5">
                        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          Propiedad de licencia sin cuotas mensuales recurrentes.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Building2 className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          Infraestructura en la nube a nombre y control directo de tu club.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          Cambios y soporte bajo demanda a{' '}
                          <strong className="font-dossier-metric text-white">65 €/hora</strong> o
                          bonos cerrados.
                        </span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDemoModal('Opción A — Licencia Pago Único')}
                    className="inline-flex w-full items-center justify-center rounded-xl border border-[#28313B] bg-[#131C25] px-5 py-3 text-xs font-extrabold tracking-wide text-white uppercase transition hover:border-[#00A8FF]/60 cursor-pointer"
                  >
                    Consultar Licencia
                  </button>
                </article>

                {/* OPCIÓN B (RECOMENDADA EN DORADO) */}
                <article className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-[#FBBF24]/60 bg-[#0D121B] p-7 shadow-[0_0_42px_-10px_rgba(251,191,36,0.24)]">
                  <div className="flex flex-col gap-4">
                    <header className="flex flex-col gap-1.5">
                      <span className="text-xs font-bold tracking-wider text-[#FBBF24] uppercase">
                        Opción B · Recomendada
                      </span>
                      <h3 className="font-dossier-display text-2xl font-extrabold text-white uppercase">
                        Suscripción Mensual Todo Incluido
                      </h3>
                      <p className="text-xs text-[#CBD5E1]">
                        Personalizada 100% con el logo, colores y nombre de tu gimnasio
                      </p>
                    </header>
                    <div className="flex flex-col gap-1 border-y border-[#FBBF24]/30 py-3">
                      <p className="font-dossier-metric text-2xl font-bold text-[#FBBF24] tabular-nums">
                        139 € / 219 € mes
                      </p>
                      <p className="text-xs text-[#CBD5E1]">
                        Alta y personalización de marca:{' '}
                        <strong className="font-dossier-metric text-white">590 € – 990 €</strong>{' '}
                        (pago único)
                      </p>
                    </div>
                    <ul className="flex flex-col gap-3">
                      <li className="flex items-start gap-2.5">
                        <Star className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          <strong className="text-white">Plan Club 139 €/mes:</strong> hasta 300
                          socios activos.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <Star className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          <strong className="text-white">Plan Pro 219 €/mes:</strong> hasta 800
                          socios + Google Play y App Store + TPV + Aforo.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#FBBF24]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          Incluye servidores, copias de seguridad, actualizaciones iOS/Android,
                          soporte y hasta 2 h/mes de cambios menores sin coste.
                        </span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      openDemoModal('Opción B — Suscripción Mensual Todo Incluido (Con tu Marca)')
                    }
                    className="inline-flex w-full items-center justify-center rounded-xl bg-[#FBBF24] px-5 py-3 text-xs font-extrabold tracking-wide text-[#261A00] uppercase transition hover:bg-[#FCD34D] cursor-pointer"
                  >
                    Solicitar Plan Mensual
                  </button>
                </article>

                {/* OPCIÓN C */}
                <article className="flex h-full flex-col justify-between gap-6 rounded-2xl border border-white/10 bg-[#0D121B] p-7">
                  <div className="flex flex-col gap-4">
                    <header className="flex flex-col gap-1">
                      <span className="text-xs font-bold tracking-wider text-[#88929D] uppercase">
                        Opción C · Llave en mano + Tranquilidad
                      </span>
                      <h3 className="font-dossier-display text-2xl font-extrabold text-white uppercase">
                        Modelo Híbrido
                      </h3>
                    </header>
                    <div className="border-y border-white/10 py-3">
                      <p className="font-dossier-metric text-2xl font-bold text-white tabular-nums">
                        79 € – 99 € / mes
                      </p>
                      <p className="mt-1 text-xs text-[#88929D]">
                        Licencia inicial:{' '}
                        <strong className="font-dossier-metric text-white">
                          1.950 € – 2.500 €
                        </strong>
                      </p>
                    </div>
                    <ul className="flex flex-col gap-3">
                      <li className="flex items-start gap-2.5">
                        <KeyRound className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          Despliegue llave en mano con una cuota mensual muy reducida.
                        </span>
                      </li>
                      <li className="flex items-start gap-2.5">
                        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                        <span className="text-xs leading-relaxed text-[#CBD5E1]">
                          Mantenimiento continuo, actualizaciones de tiendas y ajustes menores
                          incluidos cada mes.
                        </span>
                      </li>
                    </ul>
                  </div>
                  <button
                    type="button"
                    onClick={() => openDemoModal('Opción C — Modelo Híbrido')}
                    className="inline-flex w-full items-center justify-center rounded-xl border border-[#28313B] bg-[#131C25] px-5 py-3 text-xs font-extrabold tracking-wide text-white uppercase transition hover:border-[#00A8FF]/60 cursor-pointer"
                  >
                    Solicitar Propuesta Híbrida
                  </button>
                </article>
              </div>
            </div>
          </section>

          {/* BANNER DE CIERRE ÉPICO CON LOS 5 TOROS JUNTOS */}
          <section className="px-4 py-14 sm:px-6 lg:py-16">
            <div className="mx-auto max-w-7xl">
              <div className="flex flex-col gap-10 rounded-2xl border border-[#00A8FF]/40 bg-[#0D121B] p-8 shadow-[0_0_45px_-12px_rgba(0,168,255,0.3)] lg:p-12">
                <div className="grid grid-cols-1 items-center gap-8 lg:grid-cols-12">
                  <div className="flex flex-col gap-5 lg:col-span-7">
                    <img
                      src={DOSSIER_BRAND_ASSETS.logoFullUrl}
                      alt="FitnessDreams Benidorm"
                      className="h-14 w-auto self-start rounded-lg border border-white/10 bg-[#06080D] p-1 object-contain"
                    />
                    <h2 className="font-dossier-display text-3xl font-extrabold tracking-tight text-white uppercase sm:text-4xl">
                      Probado en un gimnasio real. Listo para transformar tu club.
                    </h2>
                    <div className="flex flex-wrap items-center gap-4 pt-2">
                      <button
                        type="button"
                        onClick={() => openDemoModal()}
                        className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#00A8FF] px-6 py-3.5 text-sm font-extrabold text-[#001D32] transition hover:bg-[#38BDF8] cursor-pointer"
                      >
                        <PlayCircle className="h-4 w-4" />
                        <span>Solicitar Demostración en Vivo</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePrintPdf('comercial')}
                        disabled={exportBusy !== null}
                        className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#28313B] bg-[#131C25] px-6 py-3.5 text-sm font-bold text-white transition hover:border-[#00A8FF]/60 disabled:opacity-50 cursor-pointer"
                      >
                        <FileDown className="h-4 w-4 text-[#00A8FF]" />
                        <span>Descargar Dossier Comercial PDF</span>
                      </button>
                    </div>
                  </div>

                  {/* Los 5 Avatares del Toro juntos */}
                  <div className="grid grid-cols-5 gap-2.5 lg:col-span-5">
                    {[
                      { img: DOSSIER_BRAND_ASSETS.toroOficinistaUrl, label: 'Dirección' },
                      { img: DOSSIER_BRAND_ASSETS.toroHeroUrl, label: 'Socios' },
                      { img: DOSSIER_BRAND_ASSETS.toroActionUrl, label: 'Coaches' },
                      { img: DOSSIER_BRAND_ASSETS.toroJiujitsuUrl, label: 'Jiu-Jitsu' },
                      { img: DOSSIER_BRAND_ASSETS.toroBoxeoUrl, label: 'Boxeo' },
                    ].map((toro) => (
                      <div key={toro.label} className="flex flex-col items-center gap-1.5">
                        <img
                          src={toro.img}
                          alt={`Toro ${toro.label}`}
                          className="aspect-square w-full rounded-lg border border-[#00A8FF]/40 object-cover object-top"
                        />
                        <span className="text-center text-[11px] font-bold text-[#88929D]">
                          {toro.label}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* FOOTER */}
      <footer className="border-t border-white/10 bg-[#0D121B]">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 sm:flex-row sm:px-6">
          <span className="text-xs text-[#88929D]">
            {activeDossier === 'interno'
              ? 'Dossier Interno Dirección · FitnessDreams Benidorm · Uso Exclusivo Interno'
              : 'FitnessDreams OS · Caso real FitnessDreams Benidorm · Suite Marca Propia para Gimnasios'}
          </span>
          <span className="font-dossier-metric text-xs font-semibold text-[#00A8FF]">
            6 APPS · TPV CIERRE Z · TORNOS QR
          </span>
        </div>
      </footer>

      {/* MODAL INTERACTIVO: SOLICITAR DEMOSTRACIÓN EN VIVO */}
      {demoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#06080D]/85 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0D121B] p-6 shadow-2xl">
            <header className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="font-dossier-display text-xl font-extrabold text-white uppercase">
                  Solicitar Demostración en Vivo
                </h2>
                <p className="mt-1 text-xs text-[#88929D]">
                  Sesión ejecutiva de 20 minutos con las 6 apps conectadas en directo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Cerrar ventana"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-[#28313B] bg-[#131C25] text-white transition hover:border-[#00A8FF] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </header>

            <form onSubmit={handleDemoSubmit} className="mt-5 flex flex-col gap-4">
              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dossier-club-name"
                  className="text-xs font-bold tracking-wider text-white uppercase"
                >
                  Nombre del Club / Gimnasio
                </label>
                <input
                  id="dossier-club-name"
                  type="text"
                  value={demoClubName}
                  onChange={(e) => setDemoClubName(e.target.value)}
                  placeholder="Ej. Arena Fitness Valencia"
                  className="rounded-lg border border-[#28313B] bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00A8FF]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dossier-plan-interest"
                  className="text-xs font-bold tracking-wider text-white uppercase"
                >
                  Modelo de Interés
                </label>
                <input
                  id="dossier-plan-interest"
                  type="text"
                  value={demoPlanInterest}
                  onChange={(e) => setDemoPlanInterest(e.target.value)}
                  className="rounded-lg border border-[#28313B] bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00A8FF]"
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  htmlFor="dossier-contact"
                  className="text-xs font-bold tracking-wider text-white uppercase"
                >
                  Email o Teléfono Directo
                </label>
                <input
                  id="dossier-contact"
                  type="text"
                  value={demoContact}
                  onChange={(e) => setDemoContact(e.target.value)}
                  placeholder="direccion@tuclub.es / 600 000 000"
                  className="rounded-lg border border-[#28313B] bg-[#06080D] px-3.5 py-2.5 text-sm text-white outline-none focus:border-[#00A8FF]"
                />
              </div>

              {demoError && <p className="text-xs font-medium text-rose-400">{demoError}</p>}

              {demoSubmitted && (
                <div className="rounded-lg border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5 text-xs font-medium text-emerald-300">
                  Solicitud registrada para <strong>{demoClubName}</strong>. Contacto confirmado en
                  menos de 24h con entorno demo personalizado.
                </div>
              )}

              <footer className="flex items-center justify-end gap-3 border-t border-white/10 pt-4">
                <button
                  type="button"
                  onClick={() => setDemoModalOpen(false)}
                  className="rounded-lg border border-[#28313B] bg-[#131C25] px-4 py-2.5 text-xs font-bold text-white cursor-pointer"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#00A8FF] px-5 py-2.5 text-xs font-extrabold text-[#001D32] hover:bg-[#38BDF8] cursor-pointer"
                >
                  Confirmar Demostración
                </button>
              </footer>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
