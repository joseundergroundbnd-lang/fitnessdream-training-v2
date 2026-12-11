import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  Briefcase,
  Check,
  Download,
  FileCode2,
  Film,
  Image as ImageIcon,
  Loader2,
  Map as MapIcon,
  Play,
  Printer,
  RefreshCw,
  Scissors,
  Volume2,
} from 'lucide-react';
import { ExecutiveLaunchDossierPanel } from './ExecutiveLaunchDossierPanel';
import {
  GYM_ZONE_AVATARS,
  TELJU_LOGO_URL,
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_JUMPING_AVATAR,
} from '../data/seedData';
import { GYM_ZONES } from '../data/teljuCatalog';
import type { GymZoneId } from '../types/gym';
import { printHtmlDocument } from '../utils/invoiceTemplate';
import {
  LOGO_FULL_JPG_URL,
  LOGO_NAVBAR_JPG_URL,
  buildFullLogoBenidormSvg,
  buildNavbarLogoBenidormSvg,
  downloadHighQualityJpg,
  downloadTextBlob,
} from '../utils/logoBenidormVectorExport';
import {
  TORO_PROMO_VIDEO_CHAPTERS,
  TORO_PROMO_VIDEO_MP4_FILE,
  TORO_PROMO_VIDEO_POSTER_FILE,
  TORO_PROMO_VIDEO_WEBM_FILE,
  ZONE_SIGNAGE_SPECS,
  getZoneSignageSpec,
} from '../utils/zoneSignageCatalog';
import {
  buildGiantWallMapPrintHtml,
  buildZoneVinylsPrintHtml,
  renderGiantWallMapPngDataUrl,
  renderZoneVinylPngDataUrl,
  triggerPngDownload,
} from '../utils/zoneSignageGenerator';

type SignageStudioTab = 'dossiers' | 'logo-oficial' | 'vinilos' | 'mapa-mural' | 'video-promo';

interface PromoChapterMeta {
  id: string;
  order: number;
  label: string;
  badge: string;
  zoneId?: string;
  startSec: number;
  shotBStartSec: number;
  durationSec: number;
}

interface PromoVideoStatusResponse {
  hasGeminiKey: boolean;
  mp4Exists: boolean;
  mp4SizeBytes: number;
  webmExists: boolean;
  webmSizeBytes: number;
  posterExists: boolean;
  mp4Url: string;
  webmUrl: string;
  posterUrl: string;
  meta: {
    generatedAt?: string;
    voice?: string;
    durationSec?: number;
    chapters?: PromoChapterMeta[];
  } | null;
}

function formatSecondsMmSs(sec: number): string {
  const safe = Math.max(0, Math.floor(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatMb(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export const GymSignageAndPromoPanel: React.FC = () => {
  const [activeTab, setActiveTab] = useState<SignageStudioTab>('dossiers');
  const [includeCropMarks, setIncludeCropMarks] = useState<boolean>(true);
  const [busyZoneId, setBusyZoneId] = useState<GymZoneId | 'all' | null>(null);
  const [busyMapAction, setBusyMapAction] = useState<'png' | 'print' | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Promo video state — always reads static /dossier files so it works identically on Vercel & Express
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [videoMeta, setVideoMeta] = useState<{
    durationSec?: number;
    mp4SizeBytes?: number;
    webmSizeBytes?: number;
    chapters?: PromoChapterMeta[];
  } | null>(null);
  const [canRegenerateOnServer, setCanRegenerateOnServer] = useState<boolean>(false);
  const [videoCacheBust, setVideoCacheBust] = useState<number>(1);
  const [isBuildingVideo, setIsBuildingVideo] = useState<boolean>(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [videoLoadFailed, setVideoLoadFailed] = useState<boolean>(false);

  const loadPromoVideoInfo = async (cacheKey?: number) => {
    const suffix = cacheKey ? `?v=${cacheKey}` : '';
    try {
      const metaRes = await fetch(`/dossier/toro-promo-video-meta.json${suffix}`);
      const metaType = metaRes.headers.get('content-type') || '';
      if (metaRes.ok && metaType.includes('application/json')) {
        const parsed = (await metaRes.json()) as {
          durationSec?: number;
          mp4SizeBytes?: number;
          webmSizeBytes?: number;
          chapters?: PromoChapterMeta[];
        };
        setVideoMeta(parsed);
        setVideoLoadFailed(false);
      }
    } catch {
      // Static metadata optional — video still plays directly
    }

    // Optionally detect local/AI Studio Express backend for regeneration without failing on static Vercel
    try {
      const statusRes = await fetch('/api/promo-video/status');
      const statusType = statusRes.headers.get('content-type') || '';
      if (statusRes.ok && statusType.includes('application/json')) {
        const data = (await statusRes.json()) as PromoVideoStatusResponse;
        setCanRegenerateOnServer(Boolean(data.hasGeminiKey));
        if (data.meta) {
          setVideoMeta({
            durationSec: data.meta.durationSec,
            mp4SizeBytes: data.mp4SizeBytes,
            webmSizeBytes: data.webmSizeBytes,
            chapters: data.meta.chapters,
          });
        }
      } else {
        setCanRegenerateOnServer(false);
      }
    } catch {
      setCanRegenerateOnServer(false);
    }
  };

  useEffect(() => {
    void loadPromoVideoInfo();
  }, []);

  const showTempNotice = (msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 4200);
  };

  const handleDownloadZoneVinylPng = async (zoneId: GymZoneId) => {
    const spec = getZoneSignageSpec(zoneId);
    setBusyZoneId(zoneId);
    try {
      const dataUrl = await renderZoneVinylPngDataUrl(zoneId, { includeCropMarks });
      const safeName = `Vinilo-Zona-${spec.badgeNumber}-${zoneId}-FitnessDreams.png`;
      triggerPngDownload(dataUrl, safeName);
      showTempNotice(`Vinilo HD descargado: ${safeName} (1200×1600 px).`);
    } catch (err) {
      showTempNotice(
        err instanceof Error ? err.message : 'No se pudo generar la imagen PNG del vinilo.'
      );
    } finally {
      setBusyZoneId(null);
    }
  };

  const handleDownloadAllNinePngs = async () => {
    setBusyZoneId('all');
    try {
      for (const spec of ZONE_SIGNAGE_SPECS) {
        const dataUrl = await renderZoneVinylPngDataUrl(spec.zoneId, { includeCropMarks });
        const safeName = `Vinilo-Zona-${spec.badgeNumber}-${spec.zoneId}-FitnessDreams.png`;
        triggerPngDownload(dataUrl, safeName);
        await new Promise((r) => window.setTimeout(r, 240));
      }
      showTempNotice('Descargados los 9 vinilos HD (1200×1600 px) listos para imprenta.');
    } catch (err) {
      showTempNotice(
        err instanceof Error ? err.message : 'Error descargando el pack de 9 vinilos.'
      );
    } finally {
      setBusyZoneId(null);
    }
  };

  const handlePrintSingleVinyl = (zoneId: GymZoneId) => {
    const html = buildZoneVinylsPrintHtml([zoneId]);
    printHtmlDocument(html);
  };

  const handlePrintAllNineVinyls = () => {
    const html = buildZoneVinylsPrintHtml(ZONE_SIGNAGE_SPECS.map((s) => s.zoneId));
    printHtmlDocument(html);
  };

  const handleDownloadGiantMapPng = async () => {
    setBusyMapAction('png');
    try {
      const dataUrl = await renderGiantWallMapPngDataUrl({ includeCropMarks });
      triggerPngDownload(dataUrl, 'Mapa-Gigante-Instalaciones-FitnessDreams-Benidorm.png');
      showTempNotice('Mapa Gigante HD descargado (2400×1400 px listo para lona/vinilo A1-A0).');
    } catch (err) {
      showTempNotice(
        err instanceof Error ? err.message : 'No se pudo generar el mapa gigante PNG.'
      );
    } finally {
      setBusyMapAction(null);
    }
  };

  const handlePrintGiantMap = async () => {
    setBusyMapAction('print');
    try {
      const dataUrl = await renderGiantWallMapPngDataUrl({ includeCropMarks: false });
      const html = buildGiantWallMapPrintHtml(dataUrl);
      printHtmlDocument(html);
    } catch (err) {
      showTempNotice(
        err instanceof Error ? err.message : 'No se pudo preparar la impresión del mapa.'
      );
    } finally {
      setBusyMapAction(null);
    }
  };

  const handleBuildPromoVideo = async (forceRegenerate: boolean) => {
    setIsBuildingVideo(true);
    setVideoError(null);
    try {
      const res = await fetch('/api/promo-video/build', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ forceRegenerate }),
      });
      const contentType = res.headers.get('content-type') || '';
      if (!contentType.includes('application/json')) {
        throw new Error(
          'La regeneración en directo solo está disponible desde el servidor de desarrollo; el vídeo MP4 ya está listo para reproducir y descargar aquí.'
        );
      }
      const data = (await res.json()) as { ok?: boolean; error?: string; durationSec?: number };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo generar el vídeo promocional.');
      }
      const nextBust = Date.now();
      setVideoCacheBust(nextBust);
      await loadPromoVideoInfo(nextBust);
      showTempNotice(
        `Vídeo promocional generado con voz Enceladus (${formatSecondsMmSs(data.durationSec ?? 0)}).`
      );
    } catch (err) {
      setVideoError(
        err instanceof Error ? err.message : 'Error generando el vídeo promocional con Enceladus.'
      );
    } finally {
      setIsBuildingVideo(false);
    }
  };

  const seekVideoTo = (seconds: number) => {
    const el = videoRef.current;
    if (!el) return;
    el.currentTime = Math.max(0, seconds);
    void el.play().catch(() => {
      // Autoplay may be paused until user taps play
    });
  };

  const leftSpecs = ZONE_SIGNAGE_SPECS.filter((s) => s.legendSide === 'left');
  const rightSpecs = ZONE_SIGNAGE_SPECS.filter((s) => s.legendSide === 'right');
  const chaptersMeta = videoMeta?.chapters ?? [];

  return (
    <div className="space-y-6">
      {/* Studio Header */}
      <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/30 p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <img
            src={TELJU_LOGO_URL}
            alt="Telju Fitness"
            className="w-12 h-14 object-contain rounded-lg shrink-0"
          />
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
              Dossiers Ejecutivos, Imprenta y Cartelería · FitnessDreams Benidorm
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-white mt-0.5">
              Dossiers, Logo Oficial BENIDORM, Vinilos y Vídeo
            </h2>
            <p className="text-xs sm:text-sm text-slate-400 mt-1">
              Descarga los 2 dossiers separados (Interno Dirección y Comercial para Gimnasios), el Logo Oficial en vectorial (SVG) y JPG HD, los 9 vinilos de zona, el mapa gigante y el vídeo del Toro.
            </p>
          </div>
        </div>

        {/* 5 Studio Subtabs */}
        <div className="inline-flex flex-wrap items-center gap-1.5 p-1.5 rounded-xl bg-[#06080D] border border-white/10 self-start">
          {(
            [
              { id: 'dossiers', label: 'Dossiers (Interno y Venta)', icon: Briefcase },
              { id: 'logo-oficial', label: 'Logo Oficial (SVG / JPG)', icon: FileCode2 },
              { id: 'vinilos', label: 'Vinilos por Zona (9)', icon: ImageIcon },
              { id: 'mapa-mural', label: 'Mapa Gigante Pared', icon: MapIcon },
              { id: 'video-promo', label: 'Vídeo Promo Toro', icon: Film },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#00A8FF] text-[#04070D]'
                    : 'text-slate-300 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                {t.label}
              </button>
            );
          })}
        </div>
      </div>

      {statusMessage && (
        <div
          role="status"
          className="rounded-xl bg-emerald-950/50 border border-emerald-400/40 px-4 py-3 text-xs sm:text-sm text-emerald-100 flex items-center gap-2"
        >
          <Check className="w-4 h-4 text-emerald-300 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {/* TAB 0: DOSSIERS (INTERNO DIRECCIÓN Y COMERCIAL PARA OTROS GIMNASIOS) */}
      {activeTab === 'dossiers' && <ExecutiveLaunchDossierPanel embedded />}

      {/* TAB 1: LOGO OFICIAL FITNESSDREAMS BENIDORM (VECTORIAL SVG & JPG HD) */}
      {activeTab === 'logo-oficial' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {/* Full Logo */}
          <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-4 sm:p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
                  Versión 1 · Principal (Carteles, portadas, fachada y redes)
                </p>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  Logo Completo FitnessDreams + BENIDORM
                </h3>
              </div>
              <div className="rounded-xl overflow-hidden border border-white/12 bg-[#06080D]">
                <img
                  src={LOGO_FULL_JPG_URL}
                  alt="Logo oficial completo FitnessDreams Benidorm"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-contain block"
                />
              </div>
              <p className="text-xs text-slate-400">
                Incluye la mancuerna con aro azul eléctrico, FITNESSDREΛMS, WORK YOUR DREAMS y BENIDORM debajo. Listo para imprenta (vectorial SVG infinito) y JPG alta resolución.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  void downloadHighQualityJpg(
                    LOGO_FULL_JPG_URL,
                    'FitnessDreams-Benidorm-Logo-Completo-HD.jpg'
                  ).then(() => showTempNotice('Descargado: FitnessDreams-Benidorm-Logo-Completo-HD.jpg'))
                }
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                Descargar JPG Alta Calidad (HD)
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadTextBlob(
                      buildFullLogoBenidormSvg({ transparent: false }),
                      'image/svg+xml;charset=utf-8',
                      'FitnessDreams-Benidorm-Logo-Completo-Vector.svg'
                    );
                    showTempNotice('Descargado vectorial: FitnessDreams-Benidorm-Logo-Completo-Vector.svg');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileCode2 className="w-4 h-4 text-[#33C1FF]" />
                  Vector SVG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextBlob(
                      buildFullLogoBenidormSvg({ transparent: true }),
                      'image/svg+xml;charset=utf-8',
                      'FitnessDreams-Benidorm-Logo-Completo-Transparente.svg'
                    );
                    showTempNotice('Descargado vectorial transparente para imprenta/vinilos.');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  SVG Transparente
                </button>
              </div>
            </div>
          </div>

          {/* Horizontal Logo */}
          <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-4 sm:p-5 space-y-4 flex flex-col justify-between">
            <div className="space-y-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
                  Versión 2 · Horizontal (Cabeceras, rótulos, camisetas y banners)
                </p>
                <h3 className="text-lg font-bold text-white mt-0.5">
                  Logo Horizontal FitnessDreams + BENIDORM
                </h3>
              </div>
              <div className="rounded-xl overflow-hidden border border-white/12 bg-[#06080D]">
                <img
                  src={LOGO_NAVBAR_JPG_URL}
                  alt="Logo oficial horizontal FitnessDreams Benidorm"
                  referrerPolicy="no-referrer"
                  className="w-full h-auto object-contain block"
                />
              </div>
              <p className="text-xs text-slate-400">
                Formato horizontal con la mancuerna a la izquierda y FITNESSDREΛMS con BENIDORM debajo a la derecha. Ideal para barras, ropa del club y rótulos alargados.
              </p>
            </div>
            <div className="space-y-2">
              <button
                type="button"
                onClick={() =>
                  void downloadHighQualityJpg(
                    LOGO_NAVBAR_JPG_URL,
                    'FitnessDreams-Benidorm-Logo-Horizontal-HD.jpg'
                  ).then(() => showTempNotice('Descargado: FitnessDreams-Benidorm-Logo-Horizontal-HD.jpg'))
                }
                className="w-full min-h-[42px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
              >
                <ImageIcon className="w-4 h-4" />
                Descargar JPG Alta Calidad (HD)
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => {
                    downloadTextBlob(
                      buildNavbarLogoBenidormSvg({ transparent: false }),
                      'image/svg+xml;charset=utf-8',
                      'FitnessDreams-Benidorm-Logo-Horizontal-Vector.svg'
                    );
                    showTempNotice('Descargado vectorial: FitnessDreams-Benidorm-Logo-Horizontal-Vector.svg');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileCode2 className="w-4 h-4 text-[#33C1FF]" />
                  Vector SVG
                </button>
                <button
                  type="button"
                  onClick={() => {
                    downloadTextBlob(
                      buildNavbarLogoBenidormSvg({ transparent: true }),
                      'image/svg+xml;charset=utf-8',
                      'FitnessDreams-Benidorm-Logo-Horizontal-Transparente.svg'
                    );
                    showTempNotice('Descargado vectorial horizontal transparente para imprenta/ropa.');
                  }}
                  className="min-h-[40px] px-3 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-400/45 text-emerald-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  SVG Transparente
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1: 9 ZONE INDICATIVE VINYL SIGNS */}
      {activeTab === 'vinilos' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setIncludeCropMarks((prev) => !prev)}
                className={`min-h-[40px] px-3.5 py-2 rounded-xl text-xs font-semibold border flex items-center gap-2 cursor-pointer transition-colors ${
                  includeCropMarks
                    ? 'bg-[#00A8FF]/15 border-[#00A8FF]/60 text-[#7DD3FC]'
                    : 'bg-[#06080D] border-white/15 text-slate-400'
                }`}
              >
                <Scissors className="w-3.5 h-3.5" />
                Marcas de corte imprenta: {includeCropMarks ? 'SÍ' : 'NO'}
              </button>
              <span className="text-xs text-slate-400">
                Formato HD 1200×1600 px (proporción 3:4 ideal para vinilo 60×80 cm, Forex o Metacrilato).
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handlePrintAllNineVinyls}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                <Printer className="w-3.5 h-3.5" />
                Imprimir / PDF los 9 Carteles
              </button>
              <button
                type="button"
                onClick={() => void handleDownloadAllNinePngs()}
                disabled={busyZoneId !== null}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-60 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {busyZoneId === 'all' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                Descargar Pack 9 Vinilos PNG
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {ZONE_SIGNAGE_SPECS.map((spec) => {
              const isBusy = busyZoneId === spec.zoneId || busyZoneId === 'all';
              return (
                <article
                  key={spec.zoneId}
                  className="rounded-2xl bg-[#070B13] border-2 p-4 flex flex-col justify-between gap-4 shadow-lg"
                  style={{ borderColor: `${spec.accentHex}75` }}
                >
                  {/* Visual Vinyl Preview Card */}
                  <div className="space-y-3.5">
                    <div className="flex items-center justify-between gap-2 rounded-xl bg-[#0E1627] border border-white/10 px-3 py-2">
                      <span
                        className="px-2.5 py-1 rounded-lg text-[11px] font-black text-[#04070D]"
                        style={{ backgroundColor: spec.accentHex }}
                      >
                        ZONA {spec.badgeNumber}
                      </span>
                      <span className="text-[11px] font-mono text-slate-300">
                        {spec.schedule}
                      </span>
                    </div>

                    <div className="flex flex-col items-center text-center">
                      <div
                        className="p-1 rounded-2xl border-2 shadow-[0_0_24px_rgba(0,168,255,0.22)]"
                        style={{ borderColor: spec.accentHex }}
                      >
                        <img
                          src={GYM_ZONE_AVATARS[spec.zoneId]}
                          alt={spec.vinylTitle}
                          referrerPolicy="no-referrer"
                          className="w-40 h-40 rounded-xl object-cover"
                        />
                      </div>
                      <h3 className="text-xl font-extrabold text-white mt-3 tracking-tight">
                        {spec.vinylTitle}
                      </h3>
                      <p className="text-xs font-semibold text-[#33C1FF]">
                        {spec.vinylSubtitle}
                      </p>
                      <p className="text-[11px] text-slate-400 mt-1">
                        ➜ {spec.directionHint}
                      </p>
                    </div>

                    {spec.zoneId === 'multifuncion' && (
                      <div className="grid grid-cols-3 gap-1.5">
                        {[
                          { label: 'Jiu-Jitsu', img: TORO_JIUJITSU_AVATAR },
                          { label: 'Boxeo', img: TORO_BOXEO_AVATAR },
                          { label: 'Jumping', img: TORO_JUMPING_AVATAR },
                        ].map((d) => (
                          <div
                            key={d.label}
                            className="rounded-lg bg-[#0D1526] border border-amber-400/30 p-1.5 flex items-center gap-1.5"
                          >
                            <img
                              src={d.img}
                              alt={d.label}
                              className="w-6 h-6 rounded object-cover shrink-0"
                            />
                            <span className="text-[10px] font-bold text-amber-200 truncate">
                              {d.label}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="rounded-xl bg-[#0C1322] border border-white/8 p-3 space-y-2">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-[#33C1FF]">
                        Equipamiento e Indicaciones
                      </p>
                      <ul className="space-y-1 text-[11px] text-slate-300 leading-snug">
                        {spec.keyHighlights.slice(0, 2).map((h) => (
                          <li key={h} className="flex items-start gap-1.5">
                            <span className="text-[#00A8FF] font-bold">·</span>
                            <span>{h}</span>
                          </li>
                        ))}
                      </ul>
                      <ul className="space-y-1 text-[11px] text-slate-400 border-t border-white/8 pt-2">
                        {spec.memberRules.slice(0, 2).map((r, i) => (
                          <li key={r} className="flex items-start gap-1.5">
                            <span className="text-[#38BDF8] font-mono font-bold">0{i + 1}.</span>
                            <span>{r}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    {spec.mandatoryWarning && (
                      <div className="rounded-xl bg-amber-950/50 border border-amber-400/70 p-2.5 flex items-start gap-2">
                        <AlertTriangle className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                        <p className="text-[10.5px] font-semibold text-amber-100 leading-snug">
                          {spec.mandatoryWarning}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Export Buttons */}
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/10">
                    <button
                      type="button"
                      onClick={() => void handleDownloadZoneVinylPng(spec.zoneId)}
                      disabled={isBusy}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-60 text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {busyZoneId === spec.zoneId ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Download className="w-3.5 h-3.5" />
                      )}
                      Vinilo PNG
                    </button>
                    <button
                      type="button"
                      onClick={() => handlePrintSingleVinyl(spec.zoneId)}
                      className="min-h-[40px] px-3 py-2 rounded-xl bg-[#131C2E] hover:bg-[#1B2740] text-white border border-white/15 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      Imprimir / PDF
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: GIANT WALL MAP POSTER WITH SIDE LEGENDS */}
      {activeTab === 'mapa-mural' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-white">
                Mapa Mural Gigante de Instalaciones (2400×1400 px · Formato A1/A0)
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Plano arquitectónico central con los 9 avatares Toro colocados en cada zona y las leyendas explicativas numeradas a izquierda (01–05) y derecha (06–09).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void handleDownloadGiantMapPng()}
                disabled={busyMapAction !== null}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] disabled:opacity-60 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {busyMapAction === 'png' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Download className="w-4 h-4" />
                )}
                Descargar Mapa Gigante PNG (HD)
              </button>
              <button
                type="button"
                onClick={() => void handlePrintGiantMap()}
                disabled={busyMapAction !== null}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-[#04070D] text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
              >
                {busyMapAction === 'print' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Printer className="w-4 h-4" />
                )}
                Imprimir Póster A1/A0 (PDF)
              </button>
            </div>
          </div>

          {/* Live Panoramic Poster Preview: Left Legend | Center Big Floor Plan | Right Legend */}
          <div className="rounded-2xl bg-[#060911] border-2 border-[#00A8FF]/60 p-4 sm:p-5 space-y-4 overflow-x-auto">
            {/* Poster Header */}
            <div className="rounded-xl bg-[#0C1526] border border-[#00A8FF]/35 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <img
                  src={TELJU_LOGO_URL}
                  alt="Telju"
                  className="w-10 h-11 object-contain rounded-lg"
                />
                <div>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-[#38BDF8]">
                    Plano Oficial de Instalaciones · Equipamiento Telju Design Gym
                  </p>
                  <h4 className="text-lg sm:text-xl font-black text-white tracking-tight">
                    FITNESSDREAMS BENIDORM · MAPA DE ZONAS DEL CLUB
                  </h4>
                </div>
              </div>
              <span className="px-3 py-1.5 rounded-lg bg-[#061325] border border-[#00A8FF]/50 text-xs font-mono font-bold text-[#7DD3FC]">
                HORARIO 06:00 – 23:00
              </span>
            </div>

            {/* 3-Column Wall Poster Composition */}
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch min-w-[320px]">
              {/* Left Explanatory Legend (Zones 01-05) */}
              <div className="xl:col-span-3 space-y-2.5 flex flex-col justify-between">
                {leftSpecs.map((spec) => (
                  <div
                    key={spec.zoneId}
                    className="rounded-xl bg-[#0C1424] border border-white/12 p-2.5 flex items-start gap-2.5"
                  >
                    <div className="relative shrink-0">
                      <img
                        src={GYM_ZONE_AVATARS[spec.zoneId]}
                        alt={spec.vinylTitle}
                        className="w-12 h-12 rounded-lg object-cover border border-[#00A8FF]/60"
                      />
                      <span
                        className="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded text-[10px] font-black text-[#04070D]"
                        style={{ backgroundColor: spec.accentHex }}
                      >
                        {spec.badgeNumber}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white leading-tight">
                        {spec.vinylTitle}
                      </p>
                      <p className="text-[10px] font-mono text-[#38BDF8] mt-0.5">
                        {spec.schedule}
                      </p>
                      <p className="text-[10.5px] text-slate-300 mt-1 leading-snug">
                        {spec.keyHighlights[0]}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Center Big Architectural Floor Plan with All 9 Toro Avatars */}
              <div className="xl:col-span-6 rounded-2xl bg-[#080E1A] border border-[#00A8FF]/40 p-3 flex flex-col justify-between gap-3">
                <p className="text-center text-[11px] font-bold uppercase tracking-wider text-[#7DD3FC]">
                  Plano Arquitectónico Central · Avatares Toro en cada zona
                </p>
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox="0 0 1000 500"
                    className="w-full h-auto min-w-[460px] block"
                    role="img"
                    aria-label="Mapa mural gigante de FitnessDreams Benidorm con iconos Toro en las 9 zonas"
                  >
                    <defs>
                      {GYM_ZONES.map((zone) => {
                        const r = zone.mapRegion;
                        const isTall = r.h > r.w * 1.15;
                        const isTiny = r.w < 110;
                        const s = isTiny ? 36 : isTall ? Math.min(82, r.w - 28) : Math.min(72, r.h - 22);
                        const ax = isTall || isTiny ? r.x + Math.round((r.w - s) / 2) : r.x + 12;
                        const ay = isTiny
                          ? r.y + 6
                          : isTall
                            ? r.y + Math.round((r.h - s) / 2) - 14
                            : r.y + Math.round((r.h - s) / 2);
                        return (
                          <clipPath key={`poster-clip-${zone.id}`} id={`poster-clip-${zone.id}`}>
                            <rect x={ax} y={ay} width={s} height={s} rx={9} />
                          </clipPath>
                        );
                      })}
                    </defs>

                    <path
                      d="M 24 120 Q 24 468 180 486 L 490 486 L 490 330 L 775 330 L 775 390 L 982 390 L 982 82 L 775 82 L 775 138 L 490 138 L 490 34 L 155 34 L 155 112 L 24 112 Z"
                      fill="#060A13"
                      stroke="#334155"
                      strokeWidth="3.5"
                    />

                    {GYM_ZONES.map((zone) => {
                      const spec = getZoneSignageSpec(zone.id);
                      const r = zone.mapRegion;
                      const isTall = r.h > r.w * 1.15;
                      const isTiny = r.w < 110;
                      const s = isTiny ? 36 : isTall ? Math.min(82, r.w - 28) : Math.min(72, r.h - 22);
                      const ax = isTall || isTiny ? r.x + Math.round((r.w - s) / 2) : r.x + 12;
                      const ay = isTiny
                        ? r.y + 6
                        : isTall
                          ? r.y + Math.round((r.h - s) / 2) - 14
                          : r.y + Math.round((r.h - s) / 2);

                      return (
                        <g key={zone.id}>
                          <rect
                            x={r.x}
                            y={r.y}
                            width={r.w}
                            height={r.h}
                            rx="13"
                            fill={zone.accentHex}
                            fillOpacity="0.18"
                            stroke={zone.accentHex}
                            strokeWidth="2.2"
                          />
                          <rect
                            x={ax - 1.5}
                            y={ay - 1.5}
                            width={s + 3}
                            height={s + 3}
                            rx="10"
                            fill="#04070D"
                            stroke="#FFFFFF"
                            strokeWidth="1.5"
                          />
                          <image
                            href={GYM_ZONE_AVATARS[zone.id]}
                            x={ax}
                            y={ay}
                            width={s}
                            height={s}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath={`url(#poster-clip-${zone.id})`}
                          />
                          <rect
                            x={r.x + r.w - 30}
                            y={r.y + 5}
                            width={25}
                            height={19}
                            rx="5"
                            fill={zone.accentHex}
                          />
                          <text
                            x={r.x + r.w - 17.5}
                            y={r.y + 18}
                            textAnchor="middle"
                            fill="#04070D"
                            fontSize="11.5"
                            fontWeight="800"
                          >
                            {spec.badgeNumber}
                          </text>
                          {isTall || isTiny ? (
                            <text
                              x={r.x + r.w / 2}
                              y={ay + s + (isTiny ? 15 : 20)}
                              textAnchor="middle"
                              fill="#FFFFFF"
                              fontSize={isTiny ? '10' : '14'}
                              fontWeight="800"
                            >
                              {zone.id === 'peke-gym' ? 'PEKE 3×3m' : zone.shortName.toUpperCase()}
                            </text>
                          ) : (
                            <text
                              x={ax + s + 12}
                              y={r.y + r.h / 2 + 4}
                              textAnchor="start"
                              fill="#FFFFFF"
                              fontSize="14"
                              fontWeight="800"
                            >
                              {zone.shortName.toUpperCase()}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>
                <div className="grid grid-cols-2 gap-2 rounded-xl bg-[#0D1628] border border-white/10 p-2.5 text-[11px] text-slate-300">
                  <span>01 · Acceso QR desde App Socio</span>
                  <span>02 · Uso obligatorio de toalla</span>
                  <span>03 · Recoge discos y mancuernas</span>
                  <span className="text-amber-200 font-semibold">
                    04 · Peke Gym sin monitor (bajo tutela)
                  </span>
                </div>
              </div>

              {/* Right Explanatory Legend (Zones 06-09) */}
              <div className="xl:col-span-3 space-y-2.5 flex flex-col justify-between">
                {rightSpecs.map((spec) => (
                  <div
                    key={spec.zoneId}
                    className={`rounded-xl p-2.5 flex items-start gap-2.5 border ${
                      spec.mandatoryWarning
                        ? 'bg-amber-950/35 border-amber-400/65'
                        : 'bg-[#0C1424] border-white/12'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <img
                        src={GYM_ZONE_AVATARS[spec.zoneId]}
                        alt={spec.vinylTitle}
                        className="w-12 h-12 rounded-lg object-cover border border-[#00A8FF]/60"
                      />
                      <span
                        className="absolute -top-1.5 -left-1.5 px-1.5 py-0.5 rounded text-[10px] font-black text-[#04070D]"
                        style={{ backgroundColor: spec.accentHex }}
                      >
                        {spec.badgeNumber}
                      </span>
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-white leading-tight">
                        {spec.vinylTitle}
                      </p>
                      <p className="text-[10px] font-mono text-[#38BDF8] mt-0.5">
                        {spec.schedule}
                      </p>
                      <p className="text-[10.5px] text-slate-300 mt-1 leading-snug">
                        {spec.keyHighlights[0]}
                      </p>
                      {spec.mandatoryWarning && (
                        <p className="text-[10px] font-bold text-amber-200 mt-1 leading-snug">
                          ⚠ Sin monitor · Menores bajo vigilancia de padres/tutores.
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TORO PROMOTIONAL VIDEO (ENCELADUS VOICE) */}
      {activeTab === 'video-promo' && (
        <div className="space-y-5">
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-bold text-[#33C1FF]">
                  <Volume2 className="w-4 h-4" />
                  <span>
                    Voz oficial Enceladus · Español de España neutro · Estilo Entrenador Personal
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white mt-1">
                  Vídeo Publicitario de Instalaciones narrado por El Toro
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  En cada una de las 9 zonas, el Toro abre en primera toma con el avatar de esa zona (bici en Cardio, sentadilla en Fuerza, kimono en Multifunción...) y pasa a un recorrido virtual por la maquinaria Telju.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <a
                  href={`/dossier/${TORO_PROMO_VIDEO_MP4_FILE}`}
                  download={TORO_PROMO_VIDEO_MP4_FILE}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5 whitespace-nowrap"
                >
                  <Download className="w-4 h-4" />
                  Descargar MP4{videoMeta?.mp4SizeBytes ? ` (${formatMb(videoMeta.mp4SizeBytes)})` : ''}
                </a>
                {canRegenerateOnServer && (
                  <button
                    type="button"
                    onClick={() => void handleBuildPromoVideo(true)}
                    disabled={isBuildingVideo}
                    className="min-h-[42px] px-4 py-2 rounded-xl bg-[#131C2E] hover:bg-[#1C2A44] disabled:opacity-60 text-white border border-white/15 text-xs font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {isBuildingVideo ? (
                      <Loader2 className="w-4 h-4 animate-spin text-[#00A8FF]" />
                    ) : (
                      <RefreshCw className="w-4 h-4 text-[#00A8FF]" />
                    )}
                    {isBuildingVideo
                      ? 'Generando vídeo con Enceladus...'
                      : 'Regenerar con Voz Enceladus'}
                  </button>
                )}
              </div>
            </div>

            {videoError && (
              <div
                role="alert"
                className="rounded-xl bg-rose-950/50 border border-rose-500/50 px-4 py-3 text-xs text-rose-200"
              >
                {videoError}
              </div>
            )}

            {/* 16:9 Video Player — loads static MP4/WebM directly (works on Vercel, mobile & desktop) */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              <div className="lg:col-span-8 space-y-3">
                <div className="rounded-2xl overflow-hidden bg-[#05080F] border-2 border-[#00A8FF]/45 aspect-video relative">
                  <video
                    key={videoCacheBust}
                    ref={videoRef}
                    controls
                    playsInline
                    preload="metadata"
                    poster={`/dossier/${TORO_PROMO_VIDEO_POSTER_FILE}?v=${videoCacheBust}`}
                    onError={() => setVideoLoadFailed(true)}
                    onLoadedMetadata={() => setVideoLoadFailed(false)}
                    className="w-full h-full object-contain bg-black"
                  >
                    <source
                      src={`/dossier/${TORO_PROMO_VIDEO_MP4_FILE}?v=${videoCacheBust}`}
                      type="video/mp4"
                    />
                    <source
                      src={`/dossier/${TORO_PROMO_VIDEO_WEBM_FILE}?v=${videoCacheBust}`}
                      type="video/webm"
                    />
                  </video>
                  {videoLoadFailed && (
                    <div className="absolute inset-0 bg-[#05080F]/92 flex flex-col items-center justify-center p-6 text-center gap-3">
                      <Film className="w-10 h-10 text-[#00A8FF]" />
                      <p className="text-sm font-bold text-white">
                        No se pudo cargar la vista previa del vídeo en este navegador
                      </p>
                      <a
                        href={`/dossier/${TORO_PROMO_VIDEO_MP4_FILE}`}
                        download={TORO_PROMO_VIDEO_MP4_FILE}
                        className="px-4 py-2 rounded-xl bg-[#00A8FF] text-[#04070D] text-xs font-bold flex items-center gap-1.5"
                      >
                        <Download className="w-4 h-4" />
                        Descargar Vídeo MP4 directamente
                      </a>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400 px-1">
                  <span>
                    Duración total:{' '}
                    <strong className="text-white">
                      {formatSecondsMmSs(videoMeta?.durationSec ?? 205)}
                    </strong>{' '}
                    · 1280×720 HD · MP4 H.264 listo para Instagram, WhatsApp y pantallas TV del gimnasio.
                  </span>
                  <a
                    href={`/dossier/${TORO_PROMO_VIDEO_WEBM_FILE}`}
                    download={TORO_PROMO_VIDEO_WEBM_FILE}
                    className="text-[#38BDF8] hover:underline font-semibold"
                  >
                    Descargar versión WebM
                    {videoMeta?.webmSizeBytes ? ` (${formatMb(videoMeta.webmSizeBytes)})` : ''}
                  </a>
                </div>
              </div>

              {/* Interactive Chapters List */}
              <div className="lg:col-span-4 rounded-2xl bg-[#070B13] border border-white/10 p-3.5 space-y-2.5 max-h-[460px] overflow-y-auto">
                <div className="flex items-center justify-between px-1">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-[#33C1FF]">
                    Capítulos del Tour (2 tomas por zona)
                  </h4>
                  <span className="text-[11px] font-mono text-slate-400">
                    {TORO_PROMO_VIDEO_CHAPTERS.length} bloques
                  </span>
                </div>

                {TORO_PROMO_VIDEO_CHAPTERS.map((chapter) => {
                  const timing = chaptersMeta.find((c) => c.id === chapter.id);
                  const avatarSrc = chapter.zoneId
                    ? GYM_ZONE_AVATARS[chapter.zoneId]
                    : GYM_ZONE_AVATARS['peso-libre'];

                  return (
                    <div
                      key={chapter.id}
                      className="rounded-xl bg-[#0D1526] border border-white/8 p-2.5 space-y-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <img
                          src={avatarSrc}
                          alt={chapter.label}
                          className="w-10 h-10 rounded-lg object-cover border border-[#00A8FF]/50 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold text-white truncate">
                            {chapter.label}
                          </p>
                          <p className="text-[10.5px] text-slate-400 truncate">
                            Toma 1 Toro → Toma 2 Máquinas
                          </p>
                        </div>
                        {timing && (
                          <button
                            type="button"
                            onClick={() => seekVideoTo(timing.startSec)}
                            className="px-2.5 py-1 rounded-lg bg-[#00A8FF]/20 hover:bg-[#00A8FF] text-[#7DD3FC] hover:text-[#04070D] text-[11px] font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
                            title={`Ir a ${chapter.label}`}
                          >
                            <Play className="w-3 h-3" />
                            {formatSecondsMmSs(timing.startSec)}
                          </button>
                        )}
                      </div>

                      {timing && (
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => seekVideoTo(timing.startSec)}
                            className="flex-1 py-1 px-2 rounded-md bg-[#060A13] hover:bg-[#111D35] text-[10px] font-semibold text-slate-300 cursor-pointer text-left truncate"
                          >
                            1. Toro ({formatSecondsMmSs(timing.startSec)})
                          </button>
                          <button
                            type="button"
                            onClick={() => seekVideoTo(timing.shotBStartSec)}
                            className="flex-1 py-1 px-2 rounded-md bg-[#060A13] hover:bg-[#111D35] text-[10px] font-semibold text-[#7DD3FC] cursor-pointer text-left truncate"
                          >
                            2. Máquinas ({formatSecondsMmSs(timing.shotBStartSec)})
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
