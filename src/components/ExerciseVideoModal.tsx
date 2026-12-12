import React, { useEffect } from 'react';
import { Play, Plus, RotateCcw, Video, Volume2, X } from 'lucide-react';
import type { ExerciseVideoAsset } from '../data/exerciseVideos';

export interface PrescribedExerciseMeta {
  setsLabel?: string;
  weightLabel?: string;
  restLabel?: string;
  coachName?: string;
  coachNote?: string;
}

interface ExerciseVideoModalProps {
  video: ExerciseVideoAsset | null;
  prescribed?: PrescribedExerciseMeta | null;
  onClose: () => void;
  onAddToWorkout?: (machineCode: string) => void;
}

export const ExerciseVideoModal: React.FC<ExerciseVideoModalProps> = ({
  video,
  prescribed,
  onClose,
  onAddToWorkout,
}) => {
  useEffect(() => {
    if (!video) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [video, onClose]);

  if (!video) return null;

  return (
    <div
      className="fixed inset-0 z-[70] bg-black/85 backdrop-blur-md flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label={`Vídeo técnico de ${video.title}`}
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[92svh] rounded-2xl bg-[#0D1119] border border-white/12 shadow-2xl overflow-hidden grid grid-cols-1 md:grid-cols-12"
        onClick={(e) => e.stopPropagation()}
      >
        {/* LEFT: Vertical 9:16 Toro Coach Video Stage */}
        <div className="md:col-span-6 bg-[#06080D] flex items-center justify-center relative p-3 sm:p-4">
          <div className="w-full max-w-[300px] sm:max-w-[320px] aspect-[9/16] max-h-[54svh] md:max-h-[78svh] rounded-xl overflow-hidden bg-black border border-white/10 shadow-xl relative">
            <video
              key={video.videoUrl}
              src={video.videoUrl}
              controls
              autoPlay
              playsInline
              loop
              preload="auto"
              className="w-full h-full object-cover bg-black"
            />
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar vídeo técnico"
            className="md:hidden absolute top-3 right-3 w-10 h-10 rounded-xl bg-black/75 border border-white/15 flex items-center justify-center text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* RIGHT: Athletic Specs, Prescribed Routine Data & Coach Cue */}
        <div className="md:col-span-6 p-5 sm:p-6 flex flex-col justify-between gap-4 overflow-y-auto max-h-[38svh] md:max-h-[86svh]">
          <div className="space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-[#33C1FF]">
                  Técnica Toro Coach · {video.muscleGroup} · {video.durationSec}s
                </p>
                <h3 className="text-xl sm:text-2xl font-bold text-white leading-tight mt-1">
                  {video.title}
                </h3>
                <p className="text-xs font-mono text-slate-400 mt-1">
                  {video.equipmentLabel}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Cerrar vídeo técnico"
                className="hidden md:flex w-10 h-10 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 items-center justify-center text-slate-300 hover:text-white shrink-0 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Prescribed Series / Reps / Load (when launched from a Coach Routine or Active Session) */}
            {prescribed &&
              (prescribed.setsLabel || prescribed.weightLabel || prescribed.restLabel) && (
                <div className="rounded-xl bg-[#06080D] border border-[#00A8FF]/30 p-3.5 space-y-2">
                  <p className="text-[11px] font-semibold text-[#33C1FF]">
                    {prescribed.coachName
                      ? `Pauta de Coach ${prescribed.coachName}`
                      : 'Pauta de tu rutina'}
                  </p>
                  <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
                    {prescribed.setsLabel && (
                      <div>
                        <p className="text-[10px] text-slate-500">Series × Reps</p>
                        <p className="text-sm font-bold text-white">{prescribed.setsLabel}</p>
                      </div>
                    )}
                    {prescribed.weightLabel && (
                      <div>
                        <p className="text-[10px] text-slate-500">Carga</p>
                        <p className="text-sm font-bold text-white">{prescribed.weightLabel}</p>
                      </div>
                    )}
                    {prescribed.restLabel && (
                      <div>
                        <p className="text-[10px] text-slate-500">Descanso</p>
                        <p className="text-sm font-bold text-white">{prescribed.restLabel}</p>
                      </div>
                    )}
                  </div>
                  {prescribed.coachNote && (
                    <p className="text-xs text-slate-300 border-t border-white/8 pt-2 leading-relaxed">
                      {prescribed.coachNote}
                    </p>
                  )}
                </div>
              )}

            {/* Technical Execution Key */}
            <div className="space-y-1.5 border-t border-white/8 pt-3.5">
              <p className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                <Volume2 className="w-3.5 h-3.5 text-[#33C1FF]" />
                Clave técnica del Toro Coach
              </p>
              <p className="text-sm text-slate-300 leading-relaxed">{video.coachCue}</p>
              <p className="text-xs text-slate-500 pt-1">
                {video.focusTag} · Reproducción en bucle con audio
              </p>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-3 border-t border-white/8">
            {onAddToWorkout && (
              <button
                type="button"
                onClick={() => {
                  onAddToWorkout(video.machineCode);
                  onClose();
                }}
                className="min-h-[44px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <Plus className="w-4 h-4" />
                Añadir a mi entreno
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 rounded-xl bg-white/6 hover:bg-white/10 border border-white/10 text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5 text-slate-400" />
              Volver
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ExerciseVideoInlineBadgeButton: React.FC<{
  video: ExerciseVideoAsset;
  onPlay: () => void;
  compact?: boolean;
}> = ({ video, onPlay, compact = false }) => (
  <button
    type="button"
    onClick={(e) => {
      e.stopPropagation();
      onPlay();
    }}
    aria-label={`Ver vídeo técnico de ${video.title}`}
    className={`inline-flex items-center gap-1.5 rounded-lg bg-[#00A8FF]/14 hover:bg-[#00A8FF] border border-[#00A8FF]/40 text-[#33C1FF] hover:text-[#04070D] font-bold transition-colors cursor-pointer shrink-0 whitespace-nowrap ${
      compact ? 'min-h-[34px] px-2.5 text-[11px]' : 'min-h-[40px] px-3 text-xs'
    }`}
  >
    <Play className={compact ? 'w-3 h-3 fill-current' : 'w-3.5 h-3.5 fill-current'} />
    <span>{compact ? 'Vídeo 8s' : 'Ver técnica'}</span>
  </button>
);

export const RoutineVideoSymbol: React.FC<{
  count: number;
  compact?: boolean;
}> = ({ count, compact = false }) => {
  if (count <= 0) return null;
  return (
    <span
      title={`Incluye ${count} vídeo${count === 1 ? '' : 's'} explicativo${count === 1 ? '' : 's'} del Toro Coach`}
      className={`inline-flex items-center gap-1 font-semibold text-[#33C1FF] whitespace-nowrap shrink-0 ${
        compact ? 'text-[11px]' : 'text-xs'
      }`}
    >
      <Video className={compact ? 'w-3 h-3 shrink-0' : 'w-3.5 h-3.5 shrink-0'} aria-hidden="true" />
      <span className="font-mono tabular-nums">
        {count} vídeo{count === 1 ? '' : 's'}
      </span>
    </span>
  );
};
