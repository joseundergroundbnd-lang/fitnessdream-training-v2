import React, { useMemo, useRef, useState } from 'react';
import { BookOpen, ChevronRight, MoveHorizontal, Play, Plus, X } from 'lucide-react';
import ReadingMorphCard from './ui/reading-morph-card';
import {
  FrostedFolderLookbook,
  type FolderSheet,
} from './ui/frosted-folder-lookbook';
import {
  EXERCISE_VIDEOS,
  MUSCLE_GROUP_VIDEO_SHOWCASES,
  buildFolderSheetsForGroup,
  buildMuscleGroupMorphScenes,
  getExerciseVideosByMuscleGroup,
  getPlannedExercisesForGroup,
  type ExerciseVideoAsset,
  type PlannedGroupExerciseItem,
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
  const [folderOpen, setFolderOpen] = useState<boolean>(false);
  const [selectedPendingExercise, setSelectedPendingExercise] =
    useState<PlannedGroupExerciseItem | null>(null);
  const galleryRef = useRef<HTMLDivElement>(null);

  const morphScenes = useMemo(() => buildMuscleGroupMorphScenes(), []);
  const activeGroup =
    MUSCLE_GROUP_VIDEO_SHOWCASES[selectedGroupIdx] ?? MUSCLE_GROUP_VIDEO_SHOWCASES[0];

  const groupExercises = useMemo(
    () => getPlannedExercisesForGroup(activeGroup),
    [activeGroup]
  );

  const folderSheets = useMemo(
    () => buildFolderSheetsForGroup(activeGroup),
    [activeGroup]
  );

  const readyCountInGroup = useMemo(
    () => groupExercises.filter((item) => Boolean(item.video)).length,
    [groupExercises]
  );

  const handleSelectGroup = (idx: number) => {
    setSelectedGroupIdx(idx);
    setSelectedPendingExercise(null);
    setFolderOpen(false);
  };

  const openAndScrollToNotebook = () => {
    setFolderOpen(true);
    galleryRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSelectSheet = (_sheet: FolderSheet, idx: number) => {
    const item = groupExercises[idx];
    if (!item) return;
    if (item.video) {
      setSelectedPendingExercise(null);
      onOpenVideo(item.video);
    } else {
      setSelectedPendingExercise(item);
    }
  };

  const handleQuickAddSheet = (_sheet: FolderSheet, idx: number) => {
    const item = groupExercises[idx];
    if (!item || !onAddExerciseToWorkout) return;
    onAddExerciseToWorkout(item.code);
  };

  const folderIndexLabel = `${String(selectedGroupIdx + 1).padStart(2, '0')} / ${String(
    MUSCLE_GROUP_VIDEO_SHOWCASES.length
  ).padStart(2, '0')}`;

  return (
    <section className="space-y-6" aria-label="Técnica Toro Coach · Sala de Ejecución">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs font-semibold text-[#33C1FF]">
            Técnica Toro Coach · Sala de Ejecución FitnessDreams
          </p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white tracking-tight mt-0.5">
            Elige grupo muscular y abre el cuaderno del Toro Coach
          </h2>
        </div>
        <p className="text-xs font-mono tabular-nums text-slate-400 shrink-0">
          {EXERCISE_VIDEOS.length} vídeos activos · {MUSCLE_GROUP_VIDEO_SHOWCASES.length} cuadernos musculares
        </p>
      </div>

      {/* Interactive Morph Card Selector + Synced Muscle Group Index */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left: ReadingMorphCard Muscle Group Carousel */}
        <div className="lg:col-span-7 flex flex-col gap-2.5 min-w-0">
          <ReadingMorphCard
            scenes={morphScenes}
            activeIndex={selectedGroupIdx}
            onSceneChange={(_scene, idx) => handleSelectGroup(idx)}
            onResume={openAndScrollToNotebook}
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
              {folderIndexLabel}
            </span>
          </div>
        </div>

        {/* Right: Synced Direct Muscle Group Selector */}
        <div className="lg:col-span-5 rounded-2xl bg-[#0D1119] border border-white/10 p-4 sm:p-5 flex flex-col justify-between gap-3">
          <div className="space-y-1">
            <p className="text-xs font-semibold text-[#33C1FF]">Grupos musculares</p>
            <p className="text-sm text-slate-400">
              Toca un grupo para ver la portada de su cuaderno con el Toro Coach y desplegar sus 4 ejercicios.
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
                  onClick={() => handleSelectGroup(idx)}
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
            onClick={openAndScrollToNotebook}
            className="w-full min-h-[44px] rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <BookOpen className="w-4 h-4" />
            {readyCountInGroup > 0
              ? `Abrir cuaderno de ${activeGroup.headline} (${readyCountInGroup} vídeos)`
              : `Abrir cuaderno de ${activeGroup.headline}`}
          </button>
        </div>
      </div>

      {/* Selected Muscle Group Interactive Notebook (FrostedFolderLookbook) */}
      <div
        ref={galleryRef}
        className="rounded-2xl bg-[#0D1119] border border-white/10 p-4 sm:p-6 space-y-4 scroll-mt-24"
      >
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#33C1FF]">
              Cuaderno Técnico Toro · {activeGroup.headline}
            </p>
            <h3 className="text-xl sm:text-2xl font-bold text-white mt-0.5">
              {folderOpen
                ? `4 ejercicios de ${activeGroup.headline} — toca cualquier lámina para ver el vídeo`
                : `Toca la portada del cuaderno de ${activeGroup.headline} para desplegar los vídeos`}
            </h3>
          </div>
          <p className="text-xs text-slate-400 font-mono tabular-nums">
            {readyCountInGroup} de {groupExercises.length} vídeos activos con audio
          </p>
        </div>

        <FrostedFolderLookbook
          key={activeGroup.id}
          title={activeGroup.headline}
          subtitle={
            readyCountInGroup > 0
              ? `${readyCountInGroup}/${groupExercises.length} vídeos activos · 8s con audio`
              : `${groupExercises.length} ejercicios planificados · En rodaje`
          }
          line="Técnica Toro · Sala Telju"
          footer="Benidorm · Club"
          wordmark="TORO"
          coverImage={activeGroup.coverImage}
          coverObjectPosition={activeGroup.objectPosition}
          folderIndex={folderIndexLabel}
          sheets={folderSheets}
          open={folderOpen}
          onOpenChange={(nextOpen) => {
            setFolderOpen(nextOpen);
            if (!nextOpen) setSelectedPendingExercise(null);
          }}
          onSelectSheet={handleSelectSheet}
          onQuickAddSheet={onAddExerciseToWorkout ? handleQuickAddSheet : undefined}
          openLabel={
            readyCountInGroup > 0
              ? `Abrir cuaderno · ${readyCountInGroup} vídeos`
              : `Abrir cuaderno · ${activeGroup.headline}`
          }
          closeLabel="Cerrar cuaderno"
          height="clamp(510px, 66svh, 640px)"
        />

        {/* Selected Pending-Video Exercise Cue Drawer (when tapping a sheet awaiting MP4 upload) */}
        {selectedPendingExercise && (
          <div className="rounded-xl bg-[#070B12] border border-[#00A8FF]/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <div className="flex items-center gap-2 text-xs font-mono text-[#33C1FF]">
                <span className="font-bold">{selectedPendingExercise.code}</span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span className="text-slate-400 truncate">{selectedPendingExercise.equipmentLabel}</span>
              </div>
              <p className="text-base font-bold text-white">{selectedPendingExercise.name}</p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Indicaciones Toro Coach: {selectedPendingExercise.tip}
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {onAddExerciseToWorkout && (
                <button
                  type="button"
                  onClick={() => onAddExerciseToWorkout(selectedPendingExercise.code)}
                  className="min-h-[40px] px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Añadir a mi entreno
                </button>
              )}
              <button
                type="button"
                onClick={() => setSelectedPendingExercise(null)}
                aria-label="Cerrar ficha técnica"
                className="min-h-[40px] min-w-[40px] rounded-xl bg-white/5 hover:bg-white/10 text-slate-300 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}

        {/* Quick Direct Access Bar for Active Videos (accessible & fast on mobile) */}
        {readyCountInGroup > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/8 text-xs text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <Play className="w-3.5 h-3.5 text-[#33C1FF]" />
              Consejo: toca cualquier lámina abierta para reproducir el vídeo con voz del Toro Coach en pantalla completa.
            </span>
            <button
              type="button"
              onClick={() => setFolderOpen((prev) => !prev)}
              className="text-[#33C1FF] hover:text-white font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              {folderOpen ? 'Cerrar cuaderno' : 'Desplegar las 4 láminas'}
            </button>
          </div>
        )}
      </div>
    </section>
  );
};
