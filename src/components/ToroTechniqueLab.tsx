import React, { useMemo, useRef, useState } from 'react';
import { ChevronRight, Film, MoveHorizontal, Play, Plus, Volume2 } from 'lucide-react';
import ReadingMorphCard from './ui/reading-morph-card';
import {
  EXERCISE_VIDEOS,
  MUSCLE_GROUP_VIDEO_SHOWCASES,
  buildMuscleGroupMorphScenes,
  getExerciseVideosByMuscleGroup,
  getPlannedExercisesForGroup,
  type ExerciseVideoAsset,
} from '../data/exerciseVideos';

interface ToroTechniqueLabProps {
  onOpenVideo: (video: ExerciseVideoAsset) => void;
  onAddExerciseToWorkout?: (machineCode: string) => void;
}

export const ToroTechniqueLab: React.FC<ToroTechniqueLabProps> = ({
  onOpenVideo,
  onAddExerciseToWorkout,
}) => {
  const [selectedGroupIdx, setSelectedGroupIdx] = useState<number>(0);
  const galleryRef = useRef<HTMLDivElement>(null);

  const morphScenes = useMemo(() => buildMuscleGroupMorphScenes(), []);
  const activeGroup = MUSCLE_GROUP_VIDEO_SHOWCASES[selectedGroupIdx] ?? MUSCLE_GROUP_VIDEO_SHOWCASES[0];
  const groupExercises = useMemo(
    () => getPlannedExercisesForGroup(activeGroup),
    [activeGroup]
  );
  const readyCountInGroup = useMemo(
    () => groupExercises.filter((item) => Boolean(item.video)).length,
    [groupExercises]
  );

  const scrollToGallery = () => {
    galleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <section className="space-y-6" aria-label="Técnica Toro Coach · Sala de Ejecución">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#33C1FF]">
            Técnica Toro Coach · Sala de Ejecución FitnessDreams
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Elige grupo muscular y domina cada ejercicio en 8 segundos
          </h2>
        </div>
        <p className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
          {EXERCISE_VIDEOS.length} vídeos activos · {MUSCLE_GROUP_VIDEO_SHOWCASES.length} grupos musculares
        </p>
      </div>

      {/* Interactive Morph Card Selector + Synced Muscle Group Index */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: ReadingMorphCard Muscle Group Carousel */}
        <div className="lg:col-span-7 flex flex-col gap-2.5 min-w-0">
          <ReadingMorphCard
            scenes={morphScenes}
            activeIndex={selectedGroupIdx}
            onSceneChange={(_scene, idx) => setSelectedGroupIdx(idx)}
            onResume={scrollToGallery}
            alwaysShowNav
            enableHorizontalGestures
            width="100%"
            height="min(460px, 64svh)"
            fontHref={null}
          />

          <div className="flex items-center justify-between gap-2 px-1 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <MoveHorizontal className="w-3.5 h-3.5 text-[#33C1FF] shrink-0" />
              <span className="truncate">
                Desliza izquierda o derecha en la tarjeta para cambiar de grupo muscular
              </span>
            </span>
            <span className="font-mono tabular-nums font-bold text-[#33C1FF] shrink-0">
              {String(selectedGroupIdx + 1).padStart(2, '0')} /{' '}
              {String(MUSCLE_GROUP_VIDEO_SHOWCASES.length).padStart(2, '0')}
            </span>
          </div>
        </div>

        {/* Right: Synced Direct Muscle Group Selector */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0D1119] border border-white/10 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#33C1FF]">Grupos musculares</p>
            <p className="text-sm text-slate-400">
              Toca cualquier grupo para girar la tarjeta y abrir sus vídeos del Toro Coach.
            </p>
          </div>

          <div
            className="divide-y divide-white/6 border-y border-white/8"
            role="tablist"
            aria-label="Seleccionar grupo muscular de Técnica Toro"
          >
            {MUSCLE_GROUP_VIDEO_SHOWCASES.map((group, idx) => {
              const isSelected = idx === selectedGroupIdx;
              const available = getExerciseVideosByMuscleGroup(group.muscleGroup).length;
              const total = group.plannedCodes.length;
              return (
                <button
                  key={group.id}
                  type="button"
                  role="tab"
                  aria-selected={isSelected}
                  onClick={() => setSelectedGroupIdx(idx)}
                  className={`w-full min-h-[48px] px-3 py-2.5 flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#00A8FF]/12 text-white'
                      : 'text-slate-300 hover:bg-white/[0.03] hover:text-white'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className={`font-mono text-xs tabular-nums font-bold shrink-0 ${
                        isSelected ? 'text-[#33C1FF]' : 'text-slate-500'
                      }`}
                    >
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-bold truncate">{group.headline}</p>
                      <p className="text-[11px] text-slate-500 truncate">{group.subtitle}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-xs font-mono tabular-nums whitespace-nowrap ${
                        available > 0 ? 'text-[#33C1FF] font-semibold' : 'text-slate-500'
                      }`}
                    >
                      {available > 0 ? `${available}/${total} vídeos` : 'En rodaje'}
                    </span>
                    <ChevronRight
                      className={`w-4 h-4 transition-transform ${
                        isSelected ? 'text-[#33C1FF] translate-x-0.5' : 'text-slate-600'
                      }`}
                    />
                  </div>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={scrollToGallery}
            className="w-full min-h-[44px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Play className="w-4 h-4 fill-current" />
            {readyCountInGroup > 0
              ? `Explorar vídeos de ${activeGroup.headline} (${readyCountInGroup})`
              : `Ver ejercicios planificados de ${activeGroup.headline}`}
          </button>
        </div>
      </div>

      {/* Selected Muscle Group Video Gallery */}
      <div
        ref={galleryRef}
        className="rounded-2xl bg-[#0D1119] border border-white/10 p-5 sm:p-6 space-y-5 scroll-mt-24"
      >
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/8 pb-4">
          <div>
            <p className="text-xs font-semibold text-[#33C1FF]">
              Grupo seleccionado · {activeGroup.headline}
            </p>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              Ejercicios de {activeGroup.headline} con el Toro Coach
            </h3>
          </div>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            {readyCountInGroup} de {groupExercises.length} vídeos disponibles con audio
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {groupExercises.map((item, idx) => {
            const video = item.video;

            if (video) {
              return (
                <article
                  key={item.code}
                  className="rounded-2xl bg-[#06080D] border border-white/10 hover:border-[#00A8FF]/50 transition-colors overflow-hidden flex flex-col justify-between"
                >
                  {/* Vertical 9:16 Video Preview */}
                  <button
                    type="button"
                    onClick={() => onOpenVideo(video)}
                    aria-label={`Reproducir vídeo de ${video.title}`}
                    className="group relative w-full aspect-[9/14] bg-black overflow-hidden text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00A8FF]"
                  >
                    <video
                      src={`${video.videoUrl}#t=0.4`}
                      muted
                      playsInline
                      preload="metadata"
                      className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-300"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#06080D] via-[#06080D]/25 to-black/20" />

                    {/* Center Play Affordance */}
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="w-13 h-13 rounded-full bg-[#06080D]/75 group-hover:bg-[#00A8FF] border border-white/25 group-hover:border-[#00A8FF] text-white group-hover:text-[#04070D] backdrop-blur-md flex items-center justify-center transition-colors shadow-xl">
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </span>
                    </div>

                    {/* Top Meta Strip (clean unboxed text over scrim) */}
                    <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-[11px] font-mono tabular-nums text-white/90">
                      <span className="font-bold text-[#33C1FF]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="inline-flex items-center gap-1 text-slate-200">
                        <Volume2 className="w-3 h-3 text-[#33C1FF]" />
                        {video.durationSec}s
                      </span>
                    </div>

                    {/* Bottom Title Over Measured Scrim */}
                    <div className="absolute bottom-3 left-3.5 right-3.5 space-y-1">
                      <p className="text-[11px] font-mono text-[#33C1FF] truncate">
                        {video.machineCode}
                      </p>
                      <h4 className="text-base font-bold text-white leading-snug line-clamp-2">
                        {video.title}
                      </h4>
                    </div>
                  </button>

                  {/* Card Footer */}
                  <div className="p-3.5 space-y-3 flex-1 flex flex-col justify-between">
                    <p className="text-xs text-slate-400 leading-relaxed line-clamp-3">
                      {video.coachCue}
                    </p>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => onOpenVideo(video)}
                        className="flex-1 min-h-[40px] px-3 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Ver técnica
                      </button>
                      {onAddExerciseToWorkout && (
                        <button
                          type="button"
                          onClick={() => onAddExerciseToWorkout(video.machineCode)}
                          aria-label={`Añadir ${video.title} a mi entreno`}
                          title="Añadir a mi entreno"
                          className="min-h-[40px] min-w-[40px] px-2.5 rounded-xl bg-white/6 hover:bg-white/12 border border-white/10 text-white inline-flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4 text-[#33C1FF]" />
                        </button>
                      )}
                    </div>
                  </div>
                </article>
              );
            }

            // Planned exercise awaiting video upload
            return (
              <article
                key={item.code}
                className="rounded-2xl bg-[#06080D] border border-white/8 p-4 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs font-mono text-slate-500">
                    <span>{String(idx + 1).padStart(2, '0')}</span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                      <Film className="w-3.5 h-3.5 text-slate-500" />
                      En rodaje
                    </span>
                  </div>
                  <div>
                    <p className="text-[11px] font-mono text-[#33C1FF]">{item.equipmentLabel}</p>
                    <h4 className="text-base font-bold text-white leading-snug mt-1">
                      {item.name}
                    </h4>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed">{item.tip}</p>
                </div>

                {onAddExerciseToWorkout && (
                  <button
                    type="button"
                    onClick={() => onAddExerciseToWorkout(item.code)}
                    className="w-full min-h-[40px] px-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 hover:text-white inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#33C1FF]" />
                    Añadir a mi entreno
                  </button>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
