import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarCheck,
  Coffee,
  Dumbbell,
  Eye,
  Film,
  Layers,
  PlayCircle,
  Plus,
} from 'lucide-react';
import {
  GYM_ZONE_AVATARS,
  PEKE_GYM_LOGO_URL,
  TELJU_LOGO_URL,
  TORO_BOXEO_AVATAR,
  TORO_JIUJITSU_AVATAR,
  TORO_JUMPING_AVATAR,
} from '../data/seedData';
import { GYM_ZONES, TELJU_MACHINES } from '../data/teljuCatalog';
import {
  TORO_PROMO_VIDEO_MP4_FILE,
  TORO_PROMO_VIDEO_POSTER_FILE,
  TORO_PROMO_VIDEO_WEBM_FILE,
} from '../utils/zoneSignageCatalog';
import type { GymZone, GymZoneId, MainTab, TeljuMachine } from '../types/gym';

interface ToroVideoChapter {
  id: string;
  label: string;
  startSec: number;
  zoneId?: GymZoneId;
}

const TORO_GYM_VIDEO_CHAPTERS: ToroVideoChapter[] = [
  { id: '00_intro', label: 'Bienvenida', startSec: 0 },
  { id: '01_recepcion', label: 'Recepción', startSec: 16.37, zoneId: 'recepcion' },
  { id: '02_cardio', label: 'Cardio', startSec: 34.46, zoneId: 'cardio' },
  { id: '03_fuerza_telju', label: 'Fuerza Telju', startSec: 54.55, zoneId: 'fuerza-telju' },
  { id: '04_peso_libre', label: 'Peso Libre', startSec: 75.73, zoneId: 'peso-libre' },
  { id: '05_funcional', label: 'Funcional', startSec: 94.72, zoneId: 'funcional' },
  { id: '06_multifuncion', label: 'Multifunción', startSec: 110.92, zoneId: 'multifuncion' },
  { id: '07_cafeteria', label: 'Fit Café', startSec: 129.14, zoneId: 'cafeteria' },
  { id: '08_peke_gym', label: 'Peke Gym', startSec: 147.57, zoneId: 'peke-gym' },
  { id: '09_vestuarios', label: 'Vestuarios', startSec: 166.56, zoneId: 'vestuarios' },
];

interface GymMapViewProps {
  onAddMachineToWorkout: (machine: TeljuMachine) => void;
  onNavigate: (tab: MainTab) => void;
}

const ZONE_SUBTITLES: Record<GymZoneId, string> = {
  multifuncion: 'Jiu-Jitsu · Boxeo · Jump',
  cafeteria: 'Fit Café',
  'peke-gym': 'Mini Gym Telju',
  'fuerza-telju': 'Piernas · Telju Shock',
  cardio: 'Bici · Cintas · Elípt.',
  'peso-libre': 'Mancuernas & Bancos',
  funcional: 'TRX · Plyo · Ropes',
  recepcion: 'Torno QR / NFC',
  vestuarios: 'Duchas & Taquillas',
};

const ZONE_TORO_CAPTION: Record<GymZoneId, string> = {
  cardio: 'Toro Cardio · Ciclo Indoor & Resistencia',
  'fuerza-telju': 'Toro Piernas & Fuerza · Sentadilla & Telju',
  'peso-libre': 'Toro Hierro · Mancuernas & Pedestal 70 kg',
  funcional: 'Toro Funcional · Battle Ropes & Híbrido',
  multifuncion: 'Toro Combate · Tatami Jiu-Jitsu & Boxeo',
  cafeteria: 'Toro Barista · Fit Café & Batidos Proteína',
  'peke-gym': 'Toro Cachorro · Peke Gym Infantil Telju',
  recepcion: 'Toro Recepción · Control QR & Bienvenida',
  vestuarios: 'Toro Blue Edition · Taquillas & Duchas',
};

function getMapZoneLayout(zone: GymZone): {
  avatarX: number;
  avatarY: number;
  avatarSize: number;
  avatarRadius: number;
  textX: number;
  titleY: number;
  subtitleY: number | null;
  titleSize: string;
} {
  const r = zone.mapRegion;
  switch (zone.id) {
    case 'cardio':
      return {
        avatarX: r.x + Math.round((r.w - 64) / 2),
        avatarY: r.y + 66,
        avatarSize: 64,
        avatarRadius: 12,
        textX: r.labelX,
        titleY: r.y + 154,
        subtitleY: r.y + 172,
        titleSize: '16',
      };
    case 'peso-libre':
      return {
        avatarX: r.x + 18,
        avatarY: r.y + 24,
        avatarSize: 74,
        avatarRadius: 14,
        textX: r.x + 190,
        titleY: r.y + 58,
        subtitleY: r.y + 78,
        titleSize: '16',
      };
    case 'funcional':
      return {
        avatarX: r.x + Math.round((r.w - 62) / 2),
        avatarY: r.y + 18,
        avatarSize: 62,
        avatarRadius: 12,
        textX: r.labelX,
        titleY: r.y + 104,
        subtitleY: r.y + 122,
        titleSize: '15',
      };
    case 'fuerza-telju':
      return {
        avatarX: r.x + 20,
        avatarY: r.y + 22,
        avatarSize: 76,
        avatarRadius: 14,
        textX: r.x + 206,
        titleY: r.y + 56,
        subtitleY: r.y + 76,
        titleSize: '16',
      };
    case 'recepcion':
      return {
        avatarX: r.x + 10,
        avatarY: r.y + 13,
        avatarSize: 52,
        avatarRadius: 10,
        textX: r.x + 114,
        titleY: r.y + 38,
        subtitleY: r.y + 54,
        titleSize: '14',
      };
    case 'cafeteria':
      return {
        avatarX: r.x + Math.round((r.w - 38) / 2),
        avatarY: r.y + 6,
        avatarSize: 38,
        avatarRadius: 9,
        textX: r.labelX,
        titleY: r.y + 58,
        subtitleY: null,
        titleSize: '12',
      };
    case 'peke-gym':
      return {
        avatarX: r.x + 11,
        avatarY: r.y + 5,
        avatarSize: 40,
        avatarRadius: 8,
        textX: r.labelX,
        titleY: r.y + 57,
        subtitleY: null,
        titleSize: '11',
      };
    case 'vestuarios':
      return {
        avatarX: r.x + 26,
        avatarY: r.y + 41,
        avatarSize: 84,
        avatarRadius: 15,
        textX: r.x + 188,
        titleY: r.y + 79,
        subtitleY: r.y + 99,
        titleSize: '16',
      };
    case 'multifuncion':
      return {
        avatarX: r.x + Math.round((r.w - 86) / 2),
        avatarY: r.y + 54,
        avatarSize: 86,
        avatarRadius: 16,
        textX: r.labelX,
        titleY: r.y + 168,
        subtitleY: r.y + 188,
        titleSize: '16',
      };
  }
}

export const GymMapView: React.FC<GymMapViewProps> = ({
  onAddMachineToWorkout,
  onNavigate,
}) => {
  const [selectedZoneId, setSelectedZoneId] = useState<GymZoneId>('fuerza-telju');
  const [mapMode, setMapMode] = useState<'interactivo' | 'plano-3d' | 'video-toros'>('interactivo');
  const [activeVideoChapterId, setActiveVideoChapterId] = useState<string>('00_intro');
  const [addedNotice, setAddedNotice] = useState<string | null>(null);
  const videoSectionRef = useRef<HTMLDivElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);

  const selectedZone = GYM_ZONES.find((z) => z.id === selectedZoneId) ?? GYM_ZONES[0];
  const selectedZoneAvatar = GYM_ZONE_AVATARS[selectedZone.id];
  const zoneMachines = TELJU_MACHINES.filter((m) => m.zoneId === selectedZone.id);

  const handleAddMachine = (machine: TeljuMachine) => {
    onAddMachineToWorkout(machine);
    setAddedNotice(`${machine.name} añadida a tu entreno activo.`);
    window.setTimeout(() => setAddedNotice(null), 2600);
  };

  const handleJumpToVideoChapter = (chapter: ToroVideoChapter) => {
    setActiveVideoChapterId(chapter.id);
    if (chapter.zoneId) {
      setSelectedZoneId(chapter.zoneId);
    }
    const videoEl = videoElRef.current;
    if (videoEl) {
      try {
        videoEl.currentTime = chapter.startSec;
        void videoEl.play().catch(() => {});
      } catch {
        // ignore seek before metadata load
      }
    }
  };

  const handleOpenVideoFromHeader = () => {
    setMapMode('video-toros');
    window.setTimeout(() => {
      videoSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  return (
    <div className="space-y-6">
      {/* Header & Map View Toggle */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="flex items-start gap-3.5">
          <img
            src={TELJU_LOGO_URL}
            alt="Telju Fitness — Equipamiento oficial"
            className="w-12 h-14 object-contain rounded-lg shrink-0 mt-0.5"
          />
          <div>
            <p className="text-xs font-medium text-[#33C1FF]">
              Plano Oficial Telju Design Gym · FitnessDreams Benidorm
            </p>
            <h1 className="text-3xl sm:text-4xl font-bold tracking-[0.01em] text-white mt-1">
              Mapa del Gimnasio y Maquinaria
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Toca cualquier zona o su avatar Toro FitnessDreams para ver las máquinas Telju, Sala Multifunción, Fit Café o el Peke Gym infantil 3×3 m.
            </p>
          </div>
        </div>

        <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0D121B] border border-white/10 self-start">
          <button
            type="button"
            onClick={() => setMapMode('interactivo')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              mapMode === 'interactivo'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            Mapa interactivo
          </button>
          <button
            type="button"
            onClick={() => setMapMode('plano-3d')}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              mapMode === 'plano-3d'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Eye className="w-3.5 h-3.5" />
            Render 3D Sala
          </button>
          <button
            type="button"
            onClick={handleOpenVideoFromHeader}
            className={`min-h-[40px] px-3.5 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap ${
              mapMode === 'video-toros'
                ? 'bg-[#00A8FF] text-[#04070D]'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <PlayCircle className="w-3.5 h-3.5" />
            Vídeo Toros
          </button>
        </div>
      </div>

      {addedNotice && (
        <div
          role="status"
          className="rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-4 py-3 text-sm text-white flex items-center justify-between gap-3"
        >
          <span>{addedNotice}</span>
          <button
            type="button"
            onClick={() => onNavigate('entreno')}
            className="text-xs font-semibold text-[#33C1FF] hover:underline whitespace-nowrap cursor-pointer"
          >
            Ir al entreno
          </button>
        </div>
      )}

      {/* Main Split: Interactive Map Canvas (left) + Selected Zone Inspector (right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 space-y-4">
          <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 sm:p-5 overflow-hidden">
            {mapMode === 'interactivo' ? (
              <div className="space-y-4">
                <div className="w-full overflow-x-auto">
                  <svg
                    viewBox="0 0 1000 500"
                    className="w-full h-auto min-w-[540px] block"
                    role="img"
                    aria-label="Plano interactivo del club FitnessDreams Benidorm"
                  >
                    <defs>
                      {GYM_ZONES.map((zone) => {
                        const layout = getMapZoneLayout(zone);
                        return (
                          <clipPath key={`clip-${zone.id}`} id={`zone-toro-clip-${zone.id}`}>
                            <rect
                              x={layout.avatarX}
                              y={layout.avatarY}
                              width={layout.avatarSize}
                              height={layout.avatarSize}
                              rx={layout.avatarRadius}
                            />
                          </clipPath>
                        );
                      })}
                    </defs>

                    {/* Outer architectural silhouette faithful to benidormfd2.0.pdf */}
                    <path
                      d="M 24 120 Q 24 468 180 486 L 490 486 L 490 330 L 775 330 L 775 390 L 982 390 L 982 82 L 775 82 L 775 138 L 490 138 L 490 34 L 155 34 L 155 112 L 24 112 Z"
                      fill="#070A12"
                      stroke="#1E293B"
                      strokeWidth="3"
                    />

                    {/* Subtle architectural floor grid */}
                    <g stroke="#1E293B" strokeOpacity="0.35" strokeWidth="1">
                      <line x1="155" y1="34" x2="155" y2="486" />
                      <line x1="490" y1="138" x2="490" y2="330" />
                      <line x1="775" y1="82" x2="775" y2="390" />
                    </g>

                    {/* Clickable Zones — Each with its own custom Toro FitnessDreams zone avatar */}
                    {GYM_ZONES.map((zone) => {
                      const isActive = zone.id === selectedZoneId;
                      const r = zone.mapRegion;
                      const layout = getMapZoneLayout(zone);
                      const avatarHref = GYM_ZONE_AVATARS[zone.id];
                      return (
                        <g
                          key={zone.id}
                          onClick={() => setSelectedZoneId(zone.id)}
                          className="cursor-pointer"
                          role="button"
                          tabIndex={0}
                          aria-label={`Seleccionar zona ${zone.name}`}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' || e.key === ' ') {
                              e.preventDefault();
                              setSelectedZoneId(zone.id);
                            }
                          }}
                        >
                          <rect
                            x={r.x}
                            y={r.y}
                            width={r.w}
                            height={r.h}
                            rx="14"
                            fill={isActive ? zone.accentHex : '#111827'}
                            fillOpacity={isActive ? 0.24 : 0.74}
                            stroke={isActive ? zone.accentHex : '#334155'}
                            strokeWidth={isActive ? 3 : 1.5}
                          />
                          {/* Yellow tatami detail in Sala Multifunción matching real plan */}
                          {zone.id === 'multifuncion' && (
                            <rect
                              x={r.x + 22}
                              y={r.y + 24}
                              width={r.w - 44}
                              height={r.h - 48}
                              rx="10"
                              fill="#EAB308"
                              fillOpacity={isActive ? 0.28 : 0.14}
                              stroke="#FACC15"
                              strokeOpacity="0.45"
                              strokeWidth="1.5"
                            />
                          )}
                          {/* Blue locker bays matching real plan */}
                          {zone.id === 'vestuarios' && (
                            <rect
                              x={r.x + 12}
                              y={r.y + 14}
                              width={r.w - 24}
                              height={r.h - 28}
                              rx="10"
                              fill="#2563EB"
                              fillOpacity={isActive ? 0.3 : 0.16}
                            />
                          )}

                          {/* Small Toro Avatar badge inside EVERY zone on the map */}
                          <rect
                            x={layout.avatarX - 1.5}
                            y={layout.avatarY - 1.5}
                            width={layout.avatarSize + 3}
                            height={layout.avatarSize + 3}
                            rx={layout.avatarRadius + 1}
                            fill="#04070D"
                            stroke={isActive ? '#33C1FF' : zone.accentHex}
                            strokeOpacity={isActive ? 1 : 0.55}
                            strokeWidth={isActive ? 2.2 : 1.2}
                          />
                          <image
                            href={avatarHref}
                            x={layout.avatarX}
                            y={layout.avatarY}
                            width={layout.avatarSize}
                            height={layout.avatarSize}
                            preserveAspectRatio="xMidYMid slice"
                            clipPath={`url(#zone-toro-clip-${zone.id})`}
                          />

                          {/* Zone Label */}
                          <text
                            x={layout.textX}
                            y={layout.titleY}
                            textAnchor="middle"
                            fill={isActive ? '#FFFFFF' : '#E2E8F0'}
                            fontSize={layout.titleSize}
                            fontWeight="700"
                            fontFamily="Barlow Condensed, sans-serif"
                            letterSpacing="0.03em"
                          >
                            {zone.id === 'peke-gym' ? 'PEKE 3×3m' : zone.shortName}
                          </text>
                          {layout.subtitleY !== null && (
                            <text
                              x={layout.textX}
                              y={layout.subtitleY}
                              textAnchor="middle"
                              fill={isActive ? '#BAE6FD' : '#94A3B8'}
                              fontSize="10.5"
                              fontFamily="Plus Jakarta Sans, sans-serif"
                            >
                              {ZONE_SUBTITLES[zone.id]}
                            </text>
                          )}
                        </g>
                      );
                    })}
                  </svg>
                </div>

                {/* Accessible symmetrical 3x3 zone selector grid below map (9 zones with mini Toro icons) */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 pt-3 border-t border-white/8">
                  {GYM_ZONES.map((zone) => {
                    const isActive = zone.id === selectedZoneId;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => setSelectedZoneId(zone.id)}
                        aria-pressed={isActive}
                        className={`min-h-[44px] px-2.5 py-1.5 rounded-xl text-xs font-medium cursor-pointer flex items-center gap-2 transition-colors ${
                          isActive
                            ? 'bg-[#00A8FF] text-[#04070D] font-bold'
                            : 'bg-[#131B28] text-slate-300 hover:text-white border border-white/8'
                        }`}
                      >
                        <img
                          src={GYM_ZONE_AVATARS[zone.id]}
                          alt={`Toro ${zone.shortName}`}
                          referrerPolicy="no-referrer"
                          className={`w-7 h-7 rounded-lg object-cover shrink-0 border ${
                            isActive ? 'border-[#04070D]/40' : 'border-white/15'
                          }`}
                        />
                        <span className="truncate">{zone.shortName}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            ) : mapMode === 'plano-3d' ? (
              <div className="space-y-3">
                <div className="rounded-xl overflow-hidden border border-[#00A8FF]/30 bg-[#06080D]">
                  <img
                    src="/assets/images/fitnessdreams_sala_3d_render.jpg"
                    alt="Render arquitectónico 3D exclusivo de la sala FitnessDreams Benidorm"
                    className="w-full h-auto max-h-[540px] object-contain mx-auto"
                    referrerPolicy="no-referrer"
                  />
                </div>
                <p className="text-xs text-slate-400">
                  Render 3D exclusivo rediseñado para FitnessDreams Benidorm: sala curva de cardio y fuerza en negro y azul eléctrico, carril funcional, vestuarios azules con torno QR y Sala Multifunción con tatami y sacos al fondo.
                </p>
              </div>
            ) : (
              <div ref={videoSectionRef} className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF] flex items-center gap-1.5">
                      <Film className="w-3.5 h-3.5" />
                      Recorrido Oficial · Los Toros en FitnessDreams
                    </p>
                    <h2 className="text-lg font-bold text-white mt-0.5">
                      Descubre todas las zonas del gimnasio en vídeo
                    </h2>
                  </div>
                  <span className="text-[11px] font-mono text-slate-400 shrink-0">3:23 min</span>
                </div>

                <div className="rounded-xl overflow-hidden border border-[#00A8FF]/40 bg-[#04070D]">
                  <video
                    ref={videoElRef}
                    controls
                    playsInline
                    preload="metadata"
                    poster={`/dossier/${TORO_PROMO_VIDEO_POSTER_FILE}`}
                    className="w-full aspect-video bg-black block"
                  >
                    <source src={`/dossier/${TORO_PROMO_VIDEO_MP4_FILE}`} type="video/mp4" />
                    <source src={`/dossier/${TORO_PROMO_VIDEO_WEBM_FILE}`} type="video/webm" />
                    Tu navegador no soporta la reproducción de vídeo HTML5.
                  </video>
                </div>

                <div className="space-y-2">
                  <p className="text-[11px] font-semibold text-slate-400">
                    Saltar directamente a una zona del tour:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                    {TORO_GYM_VIDEO_CHAPTERS.map((chapter) => {
                      const active = activeVideoChapterId === chapter.id;
                      return (
                        <button
                          key={chapter.id}
                          type="button"
                          onClick={() => handleJumpToVideoChapter(chapter)}
                          className={`min-h-[36px] px-2.5 py-1.5 rounded-lg text-[11px] font-bold text-left truncate cursor-pointer transition-colors ${
                            active
                              ? 'bg-[#00A8FF] text-[#04070D]'
                              : 'bg-[#131B28] text-slate-300 hover:text-white border border-white/10'
                          }`}
                        >
                          {chapter.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Always-visible compact Toro Video Tour card below the map when browsing Interactive or 3D */}
          {mapMode !== 'video-toros' && (
            <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-4 sm:p-5 space-y-3.5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF] flex items-center gap-1.5">
                    <Film className="w-3.5 h-3.5" />
                    Vídeo Oficial del Club · Los Toros en el Gimnasio
                  </p>
                  <h2 className="text-lg font-bold text-white mt-0.5">
                    Recorrido por las instalaciones FitnessDreams Benidorm
                  </h2>
                </div>
                <span className="text-xs font-mono text-slate-400 shrink-0">HD · 3:23 min</span>
              </div>

              <div className="rounded-xl overflow-hidden border border-white/15 bg-[#04070D]">
                <video
                  ref={videoElRef}
                  controls
                  playsInline
                  preload="metadata"
                  poster={`/dossier/${TORO_PROMO_VIDEO_POSTER_FILE}`}
                  className="w-full aspect-video bg-black block"
                >
                  <source src={`/dossier/${TORO_PROMO_VIDEO_MP4_FILE}`} type="video/mp4" />
                  <source src={`/dossier/${TORO_PROMO_VIDEO_WEBM_FILE}`} type="video/webm" />
                  Tu navegador no soporta la reproducción de vídeo HTML5.
                </video>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-5 gap-1.5">
                {TORO_GYM_VIDEO_CHAPTERS.map((chapter) => {
                  const active = activeVideoChapterId === chapter.id;
                  return (
                    <button
                      key={chapter.id}
                      type="button"
                      onClick={() => handleJumpToVideoChapter(chapter)}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-bold text-left truncate cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#00A8FF] text-[#04070D]'
                          : 'bg-[#131B28] text-slate-300 hover:text-white border border-white/10'
                      }`}
                    >
                      {chapter.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right: Selected Zone Detail Inspector with Large Toro Zone Avatar */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0D121B] border border-white/10 p-6 space-y-5">
          <div className="flex items-start gap-4">
            <div className="shrink-0">
              <img
                src={selectedZoneAvatar}
                alt={`Avatar Toro FitnessDreams · ${selectedZone.name}`}
                referrerPolicy="no-referrer"
                className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-[#00A8FF]/65 shadow-[0_0_24px_rgba(0,168,255,0.28)]"
              />
            </div>
            <div className="min-w-0 space-y-1.5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
                {ZONE_TORO_CAPTION[selectedZone.id]}
              </p>
              <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
                {selectedZone.name}
              </h2>
              <p className="text-xs font-mono text-slate-400">
                Horario {selectedZone.schedule}
              </p>
            </div>
          </div>

          <p className="text-sm text-slate-300 leading-relaxed">
            {selectedZone.description}
          </p>

          {/* Extra combat discipline Toro trio when Sala Multifunción is selected */}
          {selectedZone.id === 'multifuncion' && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {[
                { label: 'Jiu-Jitsu', img: TORO_JIUJITSU_AVATAR },
                { label: 'Boxeo', img: TORO_BOXEO_AVATAR },
                { label: 'Jumping', img: TORO_JUMPING_AVATAR },
              ].map((item) => (
                <div
                  key={item.label}
                  className="rounded-xl bg-[#06080D] border border-white/10 p-2 flex flex-col items-center gap-1.5"
                >
                  <img
                    src={item.img}
                    alt={`Toro ${item.label}`}
                    referrerPolicy="no-referrer"
                    className="w-12 h-12 rounded-lg object-cover border border-amber-400/40"
                  />
                  <span className="text-[11px] font-bold text-slate-200">{item.label}</span>
                </div>
              ))}
            </div>
          )}

          <ul className="space-y-2 border-t border-white/8 pt-4">
            {selectedZone.highlights.map((item) => (
              <li key={item} className="text-sm text-slate-300 flex items-start gap-2.5">
                <span className="text-[#00A8FF] font-bold mt-0.5">·</span>
                <span>{item}</span>
              </li>
            ))}
          </ul>

          {/* Peke Gym Baby Bull Logo & Mandatory Parental Supervision Notice */}
          {selectedZone.id === 'peke-gym' && (
            <div className="space-y-3 border-t border-white/8 pt-4">
              <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/40 p-4 flex items-center gap-4">
                <img
                  src={PEKE_GYM_LOGO_URL}
                  alt="Logo Toro Cachorro Peke Gym con mini mancuerna de juguete Telju"
                  referrerPolicy="no-referrer"
                  className="w-16 h-16 rounded-xl object-cover border border-[#00A8FF]/50 shrink-0"
                />
                <div className="min-w-0 space-y-1">
                  <p className="text-xs font-bold uppercase tracking-wider text-[#33C1FF]">
                    Peke Gym · 3×3 m junto a Fit Café
                  </p>
                  <p className="text-sm font-bold text-white">
                    Mini Gym de juguete marca Telju
                  </p>
                  <p className="text-xs text-slate-400">
                    Zona acotada con mini mancuernas y equipamiento de juguete Telju para que los pequeños se entretengan mientras entrenas.
                  </p>
                </div>
              </div>

              <div
                role="alert"
                className="rounded-xl bg-amber-950/45 border-2 border-amber-400/60 p-4 flex items-start gap-3"
              >
                <AlertTriangle className="w-5 h-5 text-amber-300 shrink-0 mt-0.5" />
                <div className="space-y-1 text-xs leading-relaxed">
                  <p className="font-bold text-amber-200">
                    Aviso obligatorio · Sin personal ni monitor del centro
                  </p>
                  <p className="text-amber-100/90">
                    El centro no dispone de ninguna persona ni monitor al cuidado de esta zona. Los pequeños deben permanecer siempre bajo la exclusiva vigilancia y responsabilidad de sus padres o tutores durante todo el entrenamiento.
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Contextual zone actions */}
          {selectedZone.id === 'multifuncion' && (
            <button
              type="button"
              onClick={() => onNavigate('clases')}
              className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <CalendarCheck className="w-4 h-4" />
              Reservar Jiu-Jitsu, Boxeo o Jumping Fitness
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {selectedZone.id === 'cafeteria' && (
            <button
              type="button"
              onClick={() => onNavigate('club')}
              className="w-full min-h-[46px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <Coffee className="w-4 h-4" />
              Ver carta Cafetería Fit Café
              <ArrowRight className="w-4 h-4" />
            </button>
          )}

          {/* Real Telju Machines inside this zone */}
          {zoneMachines.length > 0 && (
            <div className="space-y-3 border-t border-white/8 pt-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Dumbbell className="w-4 h-4 text-[#00A8FF]" />
                  Equipamiento Telju en esta zona
                </h3>
                <span className="text-xs font-mono tabular-nums text-slate-400">
                  {zoneMachines.length} uds.
                </span>
              </div>

              <div className="max-h-[320px] overflow-y-auto divide-y divide-white/8 pr-1">
                {zoneMachines.map((machine) => (
                  <div
                    key={machine.code}
                    className="py-3 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">
                        {machine.name}
                      </p>
                      <p className="text-xs text-slate-400 font-mono">
                        {machine.code} · {machine.muscleGroup}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleAddMachine(machine)}
                      aria-label={`Añadir ${machine.name} al entreno`}
                      className="min-h-[40px] px-3 py-1.5 rounded-lg bg-[#131B28] hover:bg-[#00A8FF] hover:text-[#04070D] text-slate-200 border border-white/10 text-xs font-medium flex items-center gap-1 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Añadir
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
