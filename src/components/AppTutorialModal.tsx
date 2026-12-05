import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  PlayCircle,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  getAppTutorialAsset,
  type TutorialAppKey,
} from '../utils/appTutorials';

export type TutorialModalTab = 'video' | 'pdf';

interface AppTutorialModalProps {
  isOpen: boolean;
  appKey: TutorialAppKey;
  initialTab: TutorialModalTab;
  onClose: () => void;
}

export const AppTutorialModal: React.FC<AppTutorialModalProps> = ({
  isOpen,
  appKey,
  initialTab,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<TutorialModalTab>(initialTab);
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);
  const [voiceGuideEnabled, setVoiceGuideEnabled] = useState<boolean>(true);
  const [activeChapterIdx, setActiveChapterIdx] = useState<number>(0);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const lastSpokenIdxRef = useRef<number>(-1);

  const asset = getAppTutorialAsset(appKey);
  const hasInteractiveNarration = asset.chapters.some((c) => Boolean(c.narrationScript));

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore speech synthesis errors on restricted platforms
      }
    }
  }, []);

  const speakChapterIndex = useCallback(
    (idx: number) => {
      if (!voiceGuideEnabled || !hasInteractiveNarration) return;
      if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      const script = asset.chapters[idx]?.narrationScript;
      if (!script) return;
      try {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(script);
        utterance.lang = 'es-ES';
        utterance.rate = 1.02;
        const voices = window.speechSynthesis.getVoices();
        const spanishVoice =
          voices.find((v) => v.lang.toLowerCase().startsWith('es-es')) ||
          voices.find((v) => v.lang.toLowerCase().startsWith('es'));
        if (spanishVoice) {
          utterance.voice = spanishVoice;
        }
        window.speechSynthesis.speak(utterance);
      } catch {
        // Ignore browser speech synthesis failures
      }
    },
    [asset.chapters, hasInteractiveNarration, voiceGuideEnabled]
  );

  useEffect(() => {
    setActiveTab(initialTab);
    setActiveChapterIdx(0);
    lastSpokenIdxRef.current = -1;
    stopSpeech();
  }, [initialTab, appKey, isOpen, stopSpeech]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        stopSpeech();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      stopSpeech();
    };
  }, [isOpen, onClose, stopSpeech]);

  if (!isOpen) return null;

  const isGold = asset.accentColor === 'gold';
  const showPdfTab = asset.hasPdf !== false;
  const isWidescreen = asset.videoAspect === '16:9';
  const effectiveTab: TutorialModalTab = showPdfTab ? activeTab : 'video';

  const resolveChapterIndexForTime = (seconds: number): number => {
    let found = 0;
    for (let i = 0; i < asset.chapters.length; i += 1) {
      const start = asset.chapters[i].startSeconds;
      if (typeof start === 'number' && seconds >= start - 0.15) {
        found = i;
      }
    }
    return found;
  };

  const handleVideoTimeUpdate = () => {
    const vid = videoRef.current;
    if (!vid || !hasInteractiveNarration) return;
    const idx = resolveChapterIndexForTime(vid.currentTime);
    if (idx !== activeChapterIdx) {
      setActiveChapterIdx(idx);
    }
    if (!vid.paused && voiceGuideEnabled && idx !== lastSpokenIdxRef.current) {
      lastSpokenIdxRef.current = idx;
      speakChapterIndex(idx);
    }
  };

  const handleJumpToChapter = (idx: number, startSeconds?: number) => {
    setActiveChapterIdx(idx);
    const vid = videoRef.current;
    if (vid && typeof startSeconds === 'number') {
      vid.currentTime = startSeconds;
      void vid.play().catch(() => {});
    }
    if (hasInteractiveNarration && voiceGuideEnabled) {
      lastSpokenIdxRef.current = idx;
      speakChapterIndex(idx);
    }
  };

  const borderAccent = isGold ? 'border-amber-400/50' : 'border-[#00A8FF]/50';
  const textAccent = isGold ? 'text-amber-300' : 'text-[#33C1FF]';
  const primaryBtn = isGold
    ? 'bg-amber-400 hover:bg-amber-300 text-[#04070D]'
    : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]';
  const badgeBg = isGold
    ? 'bg-amber-500/15 border-amber-400/40 text-amber-200'
    : 'bg-[#00A8FF]/15 border-[#00A8FF]/40 text-[#33C1FF]';

  const handleDownload = async (url: string, filename: string) => {
    setDownloadingKey(filename);
    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('download_failed');
      const blob = await response.blob();
      const blobUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = blobUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(blobUrl), 3000);
    } catch {
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } finally {
      setDownloadingKey(null);
    }
  };

  const modalNode = (
    <div
      className="fixed inset-0 z-50 bg-black/84 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Vídeo tutorial y Guía PDF de ${asset.appLabel}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className={`w-full max-w-4xl rounded-2xl bg-[#0B1018] border ${borderAccent} shadow-2xl overflow-hidden flex flex-col max-h-[92vh]`}
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 bg-[#070B11] border-b border-white/10 flex items-start justify-between gap-3">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md border text-[11px] font-bold uppercase tracking-wider ${badgeBg}`}
              >
                {asset.appLabel}
              </span>
              <span className="text-[11px] font-medium text-slate-400">
                {asset.exampleBadge}
              </span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white leading-tight">
              {asset.title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar guía y vídeo tutorial"
            className="min-h-[40px] min-w-[40px] rounded-xl bg-[#0D131E] border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switcher: Vídeo vs Guía PDF */}
        <div className="px-4 sm:px-6 pt-3.5 pb-2 bg-[#0B1018] border-b border-white/8 flex flex-wrap items-center justify-between gap-2.5">
          <div
            className="inline-flex p-1 rounded-xl bg-[#06080D] border border-white/10 gap-1"
            role="tablist"
            aria-label="Seleccionar vídeo tutorial o guía PDF"
          >
            <button
              type="button"
              role="tab"
              aria-selected={effectiveTab === 'video'}
              onClick={() => setActiveTab('video')}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                effectiveTab === 'video' ? primaryBtn : 'text-slate-300 hover:text-white'
              }`}
            >
              <PlayCircle className="w-4 h-4 shrink-0" />
              <span>Vídeo Tutorial (Voz {asset.voiceName})</span>
            </button>
            {showPdfTab && (
              <button
                type="button"
                role="tab"
                aria-selected={effectiveTab === 'pdf'}
                onClick={() => setActiveTab('pdf')}
                className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors ${
                  effectiveTab === 'pdf' ? primaryBtn : 'text-slate-300 hover:text-white'
                }`}
              >
                <FileText className="w-4 h-4 shrink-0" />
                <span>Guía Completa PDF ({asset.pdfPageCount} págs.)</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {effectiveTab === 'video' ? (
              <button
                type="button"
                onClick={() => void handleDownload(asset.videoUrl, asset.videoFilename)}
                disabled={downloadingKey === asset.videoFilename}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${primaryBtn}`}
              >
                <Download className="w-3.5 h-3.5" />
                <span>
                  {downloadingKey === asset.videoFilename ? 'Preparando...' : 'Descargar Vídeo'}
                </span>
              </button>
            ) : (
              <>
                <a
                  href={asset.pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[36px] px-3 rounded-lg bg-[#06080D] border border-white/15 hover:border-white/35 text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir PDF</span>
                </a>
                <button
                  type="button"
                  onClick={() => void handleDownload(asset.pdfUrl, asset.pdfFilename)}
                  disabled={downloadingKey === asset.pdfFilename}
                  className={`min-h-[36px] px-3 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60 ${primaryBtn}`}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {downloadingKey === asset.pdfFilename ? 'Descargando...' : 'Descargar PDF'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-6">
          {effectiveTab === 'video' ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Video Player (9:16 vertical or 16:9 widescreen desktop HD) */}
              <div
                className={
                  isWidescreen
                    ? 'lg:col-span-7 flex flex-col items-center'
                    : 'lg:col-span-5 flex flex-col items-center'
                }
              >
                <div
                  className={`w-full ${
                    isWidescreen ? 'max-w-full' : 'max-w-[320px]'
                  } rounded-2xl overflow-hidden border ${borderAccent} bg-[#06080D] shadow-xl`}
                >
                  <video
                    ref={videoRef}
                    key={asset.videoUrl}
                    src={asset.videoUrl}
                    poster={asset.videoPosterUrl}
                    controls
                    playsInline
                    preload="metadata"
                    onTimeUpdate={handleVideoTimeUpdate}
                    onPlay={() => {
                      if (!hasInteractiveNarration || !voiceGuideEnabled) return;
                      const vid = videoRef.current;
                      const idx = vid ? resolveChapterIndexForTime(vid.currentTime) : 0;
                      setActiveChapterIdx(idx);
                      lastSpokenIdxRef.current = idx;
                      speakChapterIndex(idx);
                    }}
                    onPause={stopSpeech}
                    onEnded={stopSpeech}
                    className={`w-full ${
                      isWidescreen ? 'aspect-video' : 'aspect-[9/16]'
                    } bg-[#06080D] object-contain`}
                  >
                    Tu navegador no admite la reproducción de vídeo WebM.
                  </video>
                </div>
                <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 text-[11px] text-slate-400 text-center">
                  <p className="flex items-center gap-1.5">
                    <Volume2 className={`w-3.5 h-3.5 shrink-0 ${textAccent}`} />
                    <span>
                      {hasInteractiveNarration
                        ? 'Vídeo HD 16:9 con efectos de pitido y voz guía en español sincronizada.'
                        : isWidescreen
                          ? 'Formato escritorio HD 16:9 con locución en español de España ('
                          : 'Formato móvil HD con locución profesional en español ('}
                      {!hasInteractiveNarration && (
                        <>
                          <strong className={textAccent}>Voz {asset.voiceName}</strong>). Sube el
                          volumen.
                        </>
                      )}
                    </span>
                  </p>
                  {hasInteractiveNarration && (
                    <button
                      type="button"
                      onClick={() => {
                        setVoiceGuideEnabled((prev) => {
                          const next = !prev;
                          if (!next) {
                            stopSpeech();
                          } else {
                            const vid = videoRef.current;
                            if (vid && !vid.paused) {
                              const idx = resolveChapterIndexForTime(vid.currentTime);
                              lastSpokenIdxRef.current = idx;
                              speakChapterIndex(idx);
                            }
                          }
                          return next;
                        });
                      }}
                      className={`min-h-[32px] px-3 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 cursor-pointer ${
                        voiceGuideEnabled
                          ? 'bg-[#00A8FF]/15 border-[#00A8FF]/55 text-[#7CEEFF]'
                          : 'bg-[#070B11] border-white/15 text-slate-400'
                      }`}
                    >
                      {voiceGuideEnabled ? (
                        <>
                          <Volume2 className="w-3.5 h-3.5" />
                          Voz guía ES: Activa
                        </>
                      ) : (
                        <>
                          <VolumeX className="w-3.5 h-3.5" />
                          Voz guía ES: Silenciada
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>

              {/* Step-by-Step Breakdown */}
              <div className={isWidescreen ? 'lg:col-span-5 space-y-3' : 'lg:col-span-7 space-y-3'}>
                <div className="rounded-xl bg-[#070B11] border border-white/10 p-3.5">
                  <p className={`text-[11px] font-bold uppercase tracking-wider ${textAccent}`}>
                    Recorrido Completo Desde Cero · Qué Verás en el Vídeo
                  </p>
                  <p className="text-xs text-slate-300 mt-1 leading-relaxed">{asset.subtitle}</p>
                </div>

                <ol className="space-y-2.5">
                  {asset.chapters.map((chapter, idx) => {
                    const isClickable = typeof chapter.startSeconds === 'number';
                    const isCurrent = hasInteractiveNarration && activeChapterIdx === idx;
                    return (
                      <li key={chapter.stepNumber}>
                        {isClickable ? (
                          <button
                            type="button"
                            onClick={() => handleJumpToChapter(idx, chapter.startSeconds)}
                            className={`w-full text-left rounded-xl border p-3 flex items-start gap-3 cursor-pointer transition-colors ${
                              isCurrent
                                ? 'bg-[#00A8FF]/12 border-[#00A8FF]/60'
                                : 'bg-[#070B11] border-white/10 hover:border-white/25'
                            }`}
                          >
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold shrink-0 mt-0.5 ${badgeBg}`}
                            >
                              {chapter.stepNumber}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white leading-snug">
                                {chapter.title}
                              </p>
                              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                                {chapter.summary}
                              </p>
                            </div>
                          </button>
                        ) : (
                          <div className="rounded-xl bg-[#070B11] border border-white/10 p-3 flex items-start gap-3">
                            <span
                              className={`px-2 py-0.5 rounded-md border text-[10px] font-mono font-bold shrink-0 mt-0.5 ${badgeBg}`}
                            >
                              {chapter.stepNumber}
                            </span>
                            <div className="min-w-0">
                              <p className="text-xs font-bold text-white leading-snug">
                                {chapter.title}
                              </p>
                              <p className="text-[11px] text-slate-400 mt-0.5 leading-relaxed">
                                {chapter.summary}
                              </p>
                            </div>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ol>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="rounded-xl bg-[#070B11] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <p className={`text-xs font-bold ${textAccent}`}>
                    Manual Oficial Ilustrado en PDF · {asset.pdfPageCount} páginas a todo color
                  </p>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Incluye capturas reales de cada pantalla, ejemplo práctico paso a paso,
                    explicación detallada de cada apartado e instrucciones de instalación.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleDownload(asset.pdfUrl, asset.pdfFilename)}
                  className={`min-h-[42px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 shrink-0 cursor-pointer ${primaryBtn}`}
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Guía PDF</span>
                </button>
              </div>

              {/* 3 Real Preview Pages */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {[
                  { label: 'Portada y Acceso', src: asset.pdfPreviewUrls[0] },
                  { label: 'Funciones y Ejemplo Real', src: asset.pdfPreviewUrls[1] },
                  { label: 'Apartados Avanzados', src: asset.pdfPreviewUrls[2] },
                ].map((preview) => (
                  <a
                    key={preview.label}
                    href={asset.pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`group rounded-xl overflow-hidden border border-white/10 hover:${borderAccent} bg-[#06080D] transition-all flex flex-col`}
                  >
                    <div className="aspect-[210/297] w-full overflow-hidden bg-[#06080D]">
                      <img
                        src={preview.src}
                        alt={`${preview.label} · ${asset.title}`}
                        className="w-full h-full object-cover object-top group-hover:scale-[1.02] transition-transform duration-300"
                      />
                    </div>
                    <div className="px-3 py-2 bg-[#070B11] border-t border-white/8 flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-200">
                        {preview.label}
                      </span>
                      <CheckCircle2 className={`w-3.5 h-3.5 ${textAccent}`} />
                    </div>
                  </a>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
};
