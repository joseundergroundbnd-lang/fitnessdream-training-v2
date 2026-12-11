import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Download,
  ExternalLink,
  Lock,
  Printer,
  ShieldCheck,
  SlidersHorizontal,
} from 'lucide-react';
import {
  COMMERCIAL_MODELS,
  DOSSIER_BRAND_ASSETS,
  LAUNCH_BUDGET_ROWS,
  SPAIN_MARKET_BENCHMARK,
  STITCH_MEDIA_PACK,
  STORE_LAUNCH_STEPS,
  buildExecutiveDossierHtml,
  calculateCommercialSimulation,
  formatEurInt,
  resolveImageToDataUrl,
  type CommercialModelId,
} from '../utils/executiveDossierExport';
import { printHtmlDocument } from '../utils/invoiceTemplate';
import { downloadHighQualityJpg, downloadTextBlob } from '../utils/logoBenidormVectorExport';

interface ExecutiveLaunchDossierPanelProps {
  onClose?: () => void;
}

export const ExecutiveLaunchDossierPanel: React.FC<ExecutiveLaunchDossierPanelProps> = ({
  onClose,
}) => {
  const [selectedModelId, setSelectedModelId] = useState<CommercialModelId>('saas-mensual');
  const [simulatedClubs, setSimulatedClubs] = useState<number>(10);
  const [exportBusy, setExportBusy] = useState<'pdf' | 'html' | null>(null);
  const [busyAssetId, setBusyAssetId] = useState<string | null>(null);
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);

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
      setExportFeedback(`Imagen "${title}" descargada en alta calidad lista para subir a Stitch.`);
    } catch {
      setExportFeedback(`No se pudo descargar "${title}".`);
    } finally {
      setBusyAssetId(null);
    }
  };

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

  const buildEmbeddedDossierHtml = async (): Promise<string> => {
    const [logoFullSrc, logoNavbarSrc, toroHeroSrc, toroActionSrc] = await Promise.all([
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.logoFullUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.logoNavbarUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroHeroUrl),
      resolveImageToDataUrl(DOSSIER_BRAND_ASSETS.toroActionUrl),
    ]);

    return buildExecutiveDossierHtml({
      simulatedClubs,
      selectedModelId,
      logoFullSrc,
      logoNavbarSrc,
      toroHeroSrc,
      toroActionSrc,
    });
  };

  const handlePrintPdf = async () => {
    if (exportBusy) return;
    setExportBusy('pdf');
    setExportFeedback(null);
    try {
      const html = await buildEmbeddedDossierHtml();
      printHtmlDocument(html);
      setExportFeedback(
        'Diálogo de impresión abierto. Selecciona "Guardar como PDF" con gráficos de fondo activados.',
      );
    } catch {
      setExportFeedback('No se pudo preparar la impresión PDF en este navegador.');
    } finally {
      setExportBusy(null);
    }
  };

  const handleDownloadHtml = async () => {
    if (exportBusy) return;
    setExportBusy('html');
    setExportFeedback(null);
    try {
      const html = await buildEmbeddedDossierHtml();
      downloadTextBlob(
        html,
        `Dossier-Ejecutivo-FitnessDreams-Benidorm-${simulatedClubs}-clubes.html`,
        'text/html;charset=utf-8',
      );
      setExportFeedback(
        'Archivo HTML descargado con el logo y el toro incrustados (listo para abrir sin internet o enviar por WhatsApp/email).',
      );
    } catch {
      setExportFeedback('No se pudo generar el archivo HTML descargable.');
    } finally {
      setExportBusy(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#06080D] text-slate-100 selection:bg-[#00A8FF]/30 selection:text-white">
      {/* Top Private Preview Bar */}
      <header className="sticky top-0 z-40 border-b border-white/10 bg-[#06080D]/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            {onClose && (
              <button
                type="button"
                onClick={onClose}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-white/[0.04] px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-[#00A8FF]/50 hover:text-white"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a la app
              </button>
            )}
            <img
              src={DOSSIER_BRAND_ASSETS.logoNavbarUrl}
              alt="FitnessDreams Benidorm"
              className="h-8 w-auto rounded object-contain"
            />
            <div className="hidden h-5 w-px bg-white/15 sm:block" />
            <div className="flex items-center gap-1.5 text-xs font-medium text-amber-300">
              <Lock className="h-3.5 w-3.5 shrink-0" />
              <span>Borrador privado · Solo visible para José (oculto en la web pública)</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleDownloadHtml()}
              disabled={exportBusy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#0D121B] px-3.5 py-2 text-xs font-semibold text-slate-100 transition hover:border-[#00A8FF]/60 hover:text-white disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5 text-[#00A8FF]" />
              {exportBusy === 'html' ? 'Preparando HTML...' : 'Descargar HTML Offline'}
            </button>
            <button
              type="button"
              onClick={() => void handlePrintPdf()}
              disabled={exportBusy !== null}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#00A8FF] px-4 py-2 text-xs font-bold text-[#04070D] transition hover:bg-[#38BDF8] disabled:opacity-50"
            >
              <Printer className="h-3.5 w-3.5" />
              {exportBusy === 'pdf' ? 'Maquetando PDF...' : 'Imprimir / Guardar PDF (A4)'}
            </button>
          </div>
        </div>
        {exportFeedback && (
          <div className="border-t border-[#00A8FF]/25 bg-[#00A8FF]/10 px-4 py-2 text-center text-xs text-sky-200">
            {exportFeedback}
          </div>
        )}
      </header>

      <main className="mx-auto max-w-6xl space-y-14 px-4 py-8 sm:px-6 sm:py-12">
        {/* PORTADA HERO ASIMÉTRICA */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-[#0D121B] p-6 sm:p-10">
          <div
            className="pointer-events-none absolute -top-24 -right-20 h-72 w-72 rounded-full opacity-25 blur-3xl"
            style={{ background: '#00A8FF' }}
          />

          <div className="relative grid items-center gap-8 lg:grid-cols-12">
            <div className="space-y-6 lg:col-span-7">
              <div className="flex flex-wrap items-center gap-4 border-b border-white/10 pb-5">
                <img
                  src={DOSSIER_BRAND_ASSETS.logoFullUrl}
                  alt="FitnessDreams Benidorm Logo Oficial"
                  className="h-20 w-auto rounded-lg border border-[#00A8FF]/30 object-contain sm:h-24"
                />
                <div className="space-y-1">
                  <p className="text-[11px] font-bold tracking-[0.2em] text-[#00A8FF] uppercase">
                    Dossier Estratégico de Dirección
                  </p>
                  <p className="text-xs text-slate-400">
                    Presentación para Javi · Apertura Real Enero 2026 &amp; Expansión Marca Blanca
                  </p>
                </div>
              </div>

              <div className="space-y-4">
                <h1 className="font-display text-4xl leading-[1.03] font-extrabold tracking-tight text-white sm:text-5xl">
                  Operativos en <span className="text-[#00A8FF]">Enero</span> y preparados para{' '}
                  <span className="text-[#00A8FF]">vender a otros gimnasios</span>.
                </h1>
                <p className="max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base">
                  Plan práctico de despliegue real para abrir FitnessDreams Benidorm en enero sin
                  riesgos técnicos, decisión paso a paso sobre Google Play y App Store, estudio de
                  precios reales en España y los tres modelos de comercialización para replicar la
                  plataforma con la marca de otros clubes.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-4">
                <div className="rounded-xl border border-white/10 bg-[#06080D]/80 p-3.5">
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Alta Software
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-[#00A8FF] tabular-nums">
                    ~127 €
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Dominio + tiendas Año 1</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#06080D]/80 p-3.5">
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Coste Mensual
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                    25–45 €
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Nube real hasta 600 socios</p>
                </div>
                <div className="rounded-xl border border-white/10 bg-[#06080D]/80 p-3.5">
                  <p className="text-[10px] font-semibold tracking-wider text-slate-400 uppercase">
                    Ahorro Propio
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-white tabular-nums">
                    ~2.800 €
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400">Cada año vs competencia</p>
                </div>
                <div className="rounded-xl border border-amber-400/35 bg-amber-400/[0.06] p-3.5">
                  <p className="text-[10px] font-semibold tracking-wider text-amber-300 uppercase">
                    Meta 10 Clubes
                  </p>
                  <p className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                    34.180 €
                  </p>
                  <p className="mt-0.5 text-[11px] text-amber-200/80">Año 1 en SaaS Pro</p>
                </div>
              </div>
            </div>

            {/* Protagonist Toro Avatar Portrait */}
            <div className="lg:col-span-5">
              <div className="overflow-hidden rounded-2xl border border-[#00A8FF]/35 bg-[#06080D]">
                <img
                  src={DOSSIER_BRAND_ASSETS.toroHeroUrl}
                  alt="Avatar Toro FitnessDreams Benidorm"
                  className="h-[360px] w-full object-cover object-top sm:h-[420px]"
                />
                <div className="border-t border-white/10 bg-[#080C14] px-5 py-4">
                  <p className="text-xs font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                    Identidad Corporativa Propia
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-300">
                    Logo Benidorm, avatar oficial, control QR entrada/salida, aforo en vivo, TPV con
                    Cierre Z, apps de coaches y comunidad Gym Bro bajo una sola marca.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* BLOQUE 01: GOOGLE PLAY Y APP STORE */}
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-bold tracking-[0.2em] text-[#00A8FF] uppercase">
              01 · Lanzamiento Real y Tiendas Oficiales
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              ¿Subir a Google Play y App Store? Sí, en 2 fases inteligentes.
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
              Para abrir en enero sin estrés ni bloqueos burocráticos, la jugada más inteligente es
              arrancar el día 1 con nuestra PWA bajo dominio propio y publicar la App de Socios en
              Google Play y App Store en febrero una vez ajustada con los primeros clientes reales.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-[#00A8FF]/40 bg-gradient-to-b from-[#00A8FF]/[0.08] to-[#0D121B] p-6">
              <p className="text-[11px] font-bold tracking-[0.16em] text-[#00A8FF] uppercase">
                Fase 1 · Enero (Día 1 de Apertura)
              </p>
              <h3 className="mt-2 text-lg font-bold text-white">
                Operativos al 100% con PWA + Dominio Propio
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                  <span>
                    <strong>Actualizaciones al segundo:</strong> cualquier tarifa, clase o ajuste
                    que detectemos en enero se publica sin esperar 5 días a Apple.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                  <span>
                    <strong>Instalación en 10 segundos:</strong> cartel QR en recepción para añadir
                    el icono oficial con el toro en Android e iPhone.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#00A8FF]" />
                  <span>
                    <strong>Todo funcionando el 1 de enero:</strong> tornos/acceso QR, TPV,
                    facturas, taquillas, coaches y aforo en directo.
                  </span>
                </li>
              </ul>
            </div>

            <div className="rounded-xl border border-amber-400/35 bg-gradient-to-b from-amber-400/[0.06] to-[#0D121B] p-6">
              <p className="text-[11px] font-bold tracking-[0.16em] text-amber-300 uppercase">
                Fase 2 · Febrero–Marzo (Prestigio y Retención)
              </p>
              <h3 className="mt-2 text-lg font-bold text-white">
                Publicar SOLO la App de Socios en Google Play y App Store
              </h3>
              <ul className="mt-3 space-y-2 text-sm text-slate-300">
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>Imagen de club de primer nivel:</strong> los socios buscan
                    "FitnessDreams Benidorm" directamente en App Store o Play Store.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>Notificaciones Push nativas en iPhone:</strong> avisos fiables de
                    clases, mensajes del coach y renovación de cuota.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                  <span>
                    <strong>Apps internas en privado:</strong> Dirección, TPV, Lector QR y Coaches
                    siguen en web privada (no necesitan pasar por tiendas públicas).
                  </span>
                </li>
              </ul>
            </div>
          </div>

          {/* 5 pasos de publicación */}
          <div className="rounded-xl border border-white/10 bg-[#0D121B] p-6">
            <h3 className="text-base font-bold text-white">
              Pasos exactos para subir a Google Play y App Store
            </h3>
            <div className="mt-4 divide-y divide-white/10">
              {STORE_LAUNCH_STEPS.map((item) => (
                <div
                  key={item.step}
                  className="grid gap-2 py-4 first:pt-1 last:pb-1 sm:grid-cols-12 sm:items-start"
                >
                  <div className="font-mono text-lg font-extrabold text-[#00A8FF] sm:col-span-1">
                    {item.step}
                  </div>
                  <div className="sm:col-span-7">
                    <p className="text-sm font-bold text-white">{item.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-slate-300">{item.detail}</p>
                  </div>
                  <div className="text-xs font-semibold text-amber-300 sm:col-span-4 sm:text-right">
                    {item.timing}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* BLOQUE 02: INVERSIÓN REAL ENERO */}
        <section className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-bold tracking-[0.2em] text-[#00A8FF] uppercase">
              02 · Presupuesto Exacto para FitnessDreams Benidorm
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              Inversión necesaria para arrancar en producción real
            </h2>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0D121B]">
            <table className="w-full min-w-[680px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 bg-[#0A101B] text-[11px] tracking-wider text-slate-400 uppercase">
                  <th className="px-5 py-3.5">Concepto</th>
                  <th className="px-4 py-3.5">Momento</th>
                  <th className="px-4 py-3.5 text-right">Inversión Inicial</th>
                  <th className="px-5 py-3.5 text-right">Coste Mensual</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {LAUNCH_BUDGET_ROWS.map((row) => (
                  <tr key={row.concept} className="hover:bg-white/[0.02]">
                    <td className="px-5 py-3.5">
                      <p className="font-semibold text-white">{row.concept}</p>
                      <p className="mt-0.5 text-xs text-slate-400">{row.notes}</p>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold whitespace-nowrap text-[#00A8FF]">
                      {row.phase}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold whitespace-nowrap text-white tabular-nums">
                      {row.initialEur}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold whitespace-nowrap text-slate-200 tabular-nums">
                      {row.monthlyEur}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="rounded-xl border border-white/10 bg-[#0D121B] p-5">
              <p className="text-[11px] font-bold tracking-[0.14em] text-[#00A8FF] uppercase">
                Total Software + Tiendas (sin hardware)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">
                ~127 € inicial · 25 – 45 €/mes
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Frente a contratar un software de gimnasio equivalente (~240 €/mes + alta), solo en
                Benidorm ahorramos más de <strong>2.400 €/año</strong> y somos propietarios del
                100% de la tecnología.
              </p>
            </div>
            <div className="rounded-xl border border-white/10 bg-[#0D121B] p-5">
              <p className="text-[11px] font-bold tracking-[0.14em] text-slate-400 uppercase">
                Total con Hardware Fijo Entrada/Salida (Opcional)
              </p>
              <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">
                ~580 – 1.030 € inicial · 25 – 45 €/mes
              </p>
              <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                Podemos abrir en enero con el lector Tera actual en recepción e instalar los
                lectores fijos 12V con relé de contacto seco en cuanto tengamos el torno o
                electroimán definitivo.
              </p>
            </div>
          </div>
        </section>

        {/* BLOQUE 03: ESTUDIO DE MERCADO ESPAÑA */}
        <section className="space-y-5">
          <div className="space-y-2">
            <p className="text-xs font-bold tracking-[0.2em] text-[#00A8FF] uppercase">
              03 · Estudio de Mercado en España (2025–2026)
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              Qué cobran los competidores y dónde ganamos nosotros
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
              En España hay más de 4.700 clubes y centros fitness. La mayoría de gimnasios
              independientes (150–1.000 socios) pagan cuotas altas por herramientas rígidas que
              cobran cada módulo aparte o no les dan una app realmente suya.
            </p>
          </div>

          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#0D121B]">
            <table className="w-full min-w-[740px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/15 bg-[#0A101B] text-[11px] tracking-wider text-slate-400 uppercase">
                  <th className="px-5 py-3.5">Plataforma</th>
                  <th className="px-4 py-3.5 text-right">Cuota Mensual</th>
                  <th className="px-4 py-3.5 text-right">Alta / Setup</th>
                  <th className="px-4 py-3.5">App Marca Blanca</th>
                  <th className="px-5 py-3.5">Comparativa directa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/10">
                {SPAIN_MARKET_BENCHMARK.map((row) => (
                  <tr
                    key={row.brand}
                    className={
                      row.isOurs
                        ? 'bg-[#00A8FF]/12 font-medium text-white'
                        : 'hover:bg-white/[0.02]'
                    }
                  >
                    <td className="px-5 py-3.5 font-bold text-white">{row.brand}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-bold whitespace-nowrap tabular-nums">
                      {row.monthlyPrice}
                    </td>
                    <td className="px-4 py-3.5 text-right font-mono whitespace-nowrap tabular-nums">
                      {row.setupFee}
                    </td>
                    <td className="px-4 py-3.5 text-xs text-slate-200">{row.whiteLabelApp}</td>
                    <td className="px-5 py-3.5 text-xs leading-relaxed text-slate-300">
                      {row.weaknessOrEdge}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* BLOQUE 04: COMERCIALIZACIÓN A OTROS GIMNASIOS + SIMULADOR */}
        <section className="space-y-6">
          <div className="space-y-2">
            <p className="text-xs font-bold tracking-[0.2em] text-[#00A8FF] uppercase">
              04 · Comercialización Marca Blanca a Otros Gimnasios
            </p>
            <h2 className="font-display text-3xl font-extrabold tracking-tight text-white">
              Qué nos supone adaptarla y cuánto cobrar según el modelo
            </h2>
            <p className="max-w-3xl text-sm leading-relaxed text-slate-300">
              Una vez empaquetada como plantilla multi-club (2–3 semanas de trabajo único para
              separar colores, logo, avatar, tarifas y salas en configuración), adaptar la suite a
              un nuevo gimnasio cuesta solo <strong>1–2 días de trabajo</strong> y{' '}
              <strong>10–25 €/mes de nube</strong>, dejando un margen bruto superior al 85%.
            </p>
          </div>

          {/* 3 Modelos de Venta */}
          <div className="grid gap-4 lg:grid-cols-3">
            {COMMERCIAL_MODELS.map((model) => {
              const isSelected = selectedModelId === model.id;
              return (
                <button
                  key={model.id}
                  type="button"
                  onClick={() => setSelectedModelId(model.id)}
                  className={`flex flex-col rounded-2xl border p-6 text-left transition ${
                    isSelected
                      ? 'border-[#00A8FF] bg-gradient-to-b from-[#00A8FF]/[0.12] to-[#0D121B]'
                      : model.recommended
                        ? 'border-amber-400/40 bg-[#0D121B] hover:border-[#00A8FF]/70'
                        : 'border-white/10 bg-[#0D121B] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`text-[11px] font-extrabold tracking-[0.16em] uppercase ${
                        model.recommended ? 'text-amber-300' : 'text-[#00A8FF]'
                      }`}
                    >
                      {model.code}
                    </span>
                    {isSelected && (
                      <span className="text-[11px] font-bold text-[#00A8FF]">En simulador</span>
                    )}
                  </div>

                  <h3 className="mt-2 text-lg font-extrabold text-white">{model.title}</h3>
                  <p className="mt-1 text-xs text-slate-400">{model.subtitle}</p>

                  <div className="mt-4 grid grid-cols-2 gap-2.5 rounded-xl border border-white/10 bg-[#06080D]/80 p-3.5">
                    <div>
                      <p className="text-[10px] tracking-wider text-slate-400 uppercase">
                        Alta / Licencia
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-white tabular-nums">
                        {model.setupPriceRange}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] tracking-wider text-slate-400 uppercase">
                        Cuota Mensual
                      </p>
                      <p className="mt-1 font-mono text-sm font-extrabold text-[#00A8FF] tabular-nums">
                        {model.monthlyPriceRange}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 border-b border-white/10 pb-3 text-xs leading-relaxed text-slate-200">
                    <strong className="text-white">Política de cambios:</strong>{' '}
                    {model.changesPolicy}
                  </div>

                  <ul className="mt-3.5 flex-1 space-y-2 text-xs leading-relaxed text-slate-300">
                    {model.pros.map((pro) => (
                      <li key={pro} className="flex gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#00A8FF]" />
                        <span>{pro}</span>
                      </li>
                    ))}
                  </ul>

                  <p className="mt-4 border-t border-white/10 pt-3 text-[11px] text-slate-400">
                    <strong className="text-slate-200">Ideal para:</strong> {model.bestFor}
                  </p>
                </button>
              );
            })}
          </div>

          {/* SIMULADOR INTERACTIVO DE RENTABILIDAD */}
          <div className="rounded-2xl border border-[#00A8FF]/35 bg-[#0D121B] p-6 sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
              <div>
                <p className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-[#00A8FF] uppercase">
                  <SlidersHorizontal className="h-3.5 w-3.5" />
                  Simulador de Ingresos para Presentar a Javi
                </p>
                <h3 className="mt-1 text-xl font-extrabold text-white">
                  Proyección real con {simulatedClubs}{' '}
                  {simulatedClubs === 1 ? 'gimnasio cliente' : 'gimnasios clientes'}
                </h3>
              </div>

              <div className="flex w-full max-w-xs flex-col gap-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-slate-400">Número de gimnasios:</span>
                  <span className="font-mono text-base font-extrabold text-[#00A8FF] tabular-nums">
                    {simulatedClubs} clubes
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={40}
                  step={1}
                  value={simulatedClubs}
                  onChange={(e) => setSimulatedClubs(Number(e.target.value))}
                  className="h-2 w-full cursor-pointer accent-[#00A8FF]"
                />
                <div className="flex justify-between font-mono text-[10px] text-slate-500">
                  <span>1 club</span>
                  <span>10 clubes</span>
                  <span>25 clubes</span>
                  <span>40 clubes</span>
                </div>
              </div>
            </div>

            <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-4">
                <p className="text-[11px] tracking-wider text-slate-400 uppercase">
                  Ingreso Mensual Recurrente
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-[#00A8FF] tabular-nums">
                  {formatEurInt(activeSim.monthlyRecurringEur)}/mes
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-4">
                <p className="text-[11px] tracking-wider text-slate-400 uppercase">
                  Facturación Año 1
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">
                  {formatEurInt(activeSim.year1GrossEur)}
                </p>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#06080D] p-4">
                <p className="text-[11px] tracking-wider text-slate-400 uppercase">
                  Facturación Acumulada 3 Años
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-white tabular-nums">
                  {formatEurInt(activeSim.year3GrossEur)}
                </p>
              </div>
              <div className="rounded-xl border border-amber-400/40 bg-amber-400/[0.06] p-4">
                <p className="text-[11px] tracking-wider text-amber-300 uppercase">
                  Beneficio Neto 3 Años ({activeSim.grossMarginPct}%)
                </p>
                <p className="mt-1 font-mono text-2xl font-extrabold text-amber-300 tabular-nums">
                  {formatEurInt(activeSim.year3NetEur)}
                </p>
              </div>
            </div>

            {/* Tabla comparativa automática de los 3 modelos para N clubes */}
            <div className="mt-5 overflow-x-auto rounded-xl border border-white/10">
              <table className="w-full min-w-[640px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-white/10 bg-[#06080D] tracking-wider text-slate-400 uppercase">
                    <th className="px-4 py-3">Modelo ({simulatedClubs} clubes)</th>
                    <th className="px-4 py-3 text-right">Recurrente / Mes</th>
                    <th className="px-4 py-3 text-right">Año 1 Bruto</th>
                    <th className="px-4 py-3 text-right">3 Años Bruto</th>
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
                          ? 'bg-[#00A8FF]/12 text-white'
                          : 'bg-[#0B1019] text-slate-300 hover:bg-white/[0.03]'
                      }`}
                    >
                      <td className="px-4 py-3 font-bold text-white">{model.title}</td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatEurInt(sim.monthlyRecurringEur)}/mes
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums">
                        {formatEurInt(sim.year1GrossEur)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums">
                        {formatEurInt(sim.year3GrossEur)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-extrabold text-[#00A8FF] tabular-nums">
                        {formatEurInt(sim.year3NetEur)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>

        {/* CIERRE ESTRATÉGICO CON AVATAR TORO */}
        <section className="rounded-2xl border border-[#00A8FF]/35 bg-gradient-to-br from-[#0D1626] to-[#0A0E17] p-6 sm:p-8">
          <div className="grid items-center gap-6 md:grid-cols-12">
            <div className="md:col-span-3">
              <img
                src={DOSSIER_BRAND_ASSETS.toroActionUrl}
                alt="Toro FitnessDreams Mancuernas"
                className="h-44 w-full rounded-xl border border-white/15 object-cover object-top"
              />
            </div>
            <div className="space-y-3 md:col-span-9">
              <div className="flex items-center gap-2 text-xs font-bold tracking-[0.18em] text-amber-300 uppercase">
                <ShieldCheck className="h-4 w-4" />
                Conclusión Ejecutiva para Presentar a Javi
              </div>
              <h3 className="font-display text-2xl font-extrabold text-white">
                Enero validamos en Benidorm · Febrero subimos a tiendas · Abril vendemos a otros
                clubes
              </h3>
              <p className="text-sm leading-relaxed text-slate-300">
                Con menos de 130 € de puesta en marcha software abrimos el gimnasio el 1 de enero
                con nuestra propia plataforma. Después de 90 días reales en Benidorm tendremos el
                mejor escaparate vivo de España para comercializar la suite en{' '}
                <strong className="text-white">
                  SaaS mensual (590–990 € alta + 139–219 €/mes con cambios menores hasta 2h/mes)
                </strong>{' '}
                o en{' '}
                <strong className="text-white">
                  licencia sin cuota (3.500–6.900 € + cambios a 65 €/hora)
                </strong>
                .
              </p>
              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handlePrintPdf()}
                  disabled={exportBusy !== null}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#00A8FF] px-5 py-2.5 text-xs font-extrabold text-[#04070D] transition hover:bg-[#38BDF8] disabled:opacity-50"
                >
                  <Printer className="h-4 w-4" />
                  Guardar Dossier en PDF (4 Páginas A4)
                </button>
                <button
                  type="button"
                  onClick={() => void handleDownloadHtml()}
                  disabled={exportBusy !== null}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/[0.05] px-4 py-2.5 text-xs font-bold text-white transition hover:border-[#00A8FF]/60 disabled:opacity-50"
                >
                  <ExternalLink className="h-4 w-4 text-[#00A8FF]" />
                  Descargar copia HTML privada
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* PACK PRIVADO DE IMÁGENES PARA GOOGLE STITCH (5 TOROS + LOGO BENIDORM) */}
        <section className="space-y-5 rounded-2xl border border-white/10 bg-[#0D121B] p-6 sm:p-8">
          <div className="space-y-1.5">
            <p className="text-xs font-bold tracking-[0.2em] text-[#00A8FF] uppercase">
              Pack Visual Privado para Google Stitch
            </p>
            <h3 className="font-display text-2xl font-extrabold text-white">
              Descarga los 5 avatares del Toro (incluido el nuevo Toro Oficinista) + Logo Benidorm
            </h3>
            <p className="text-xs leading-relaxed text-slate-400">
              Guarda estas imágenes en tu dispositivo y súbelas como referencia en Stitch junto al
              prompt comercial para que mantenga exactamente vuestros personajes y marca.
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {STITCH_MEDIA_PACK.map((asset) => (
              <div
                key={asset.id}
                className="flex flex-col overflow-hidden rounded-xl border border-white/10 bg-[#06080D]"
              >
                <img
                  src={asset.url}
                  alt={asset.title}
                  className="h-52 w-full object-cover object-top"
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
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-[#0D121B] px-3 py-2 text-xs font-semibold text-slate-100 transition hover:border-[#00A8FF] hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5 text-[#00A8FF]" />
                    {busyAssetId === asset.id ? 'Descargando...' : 'Descargar JPG HD'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
};
