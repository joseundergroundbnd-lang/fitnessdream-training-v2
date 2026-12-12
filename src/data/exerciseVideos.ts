import type { CoachRoutine, CoachRoutineExercise, MuscleGroup } from '../types/gym';
import { getMachineByCode } from './teljuCatalog';
import type { ReadingScene } from '../components/ui/reading-morph-card';
import type { FolderSheet } from '../components/ui/frosted-folder-lookbook';

export interface ExerciseVideoAsset {
  /** Exact canonical machine/exercise code in teljuCatalog.ts (e.g. '4SHP01/0', 'MANC-01') */
  machineCode: string;
  title: string;
  muscleGroup: Exclude<MuscleGroup, 'Cardio'>;
  equipmentLabel: string;
  videoUrl: string;
  durationSec: number;
  coachCue: string;
  focusTag: string;
}

export interface MuscleGroupVideoShowcase {
  id: string;
  muscleGroup: Exclude<MuscleGroup, 'Cardio'>;
  headline: string;
  subtitle: string;
  synopsis: string;
  coverImage: string;
  objectPosition: string;
  plannedCodes: string[];
}

export const EXERCISE_VIDEOS: ExerciseVideoAsset[] = [
  // =========================================================================
  // PECHO — 4 vídeos oficiales Toro Coach (100% activos)
  // =========================================================================
  {
    machineCode: '4SHP01/0',
    title: 'Press Banca Convergente Discos',
    muscleGroup: 'Pecho',
    equipmentLabel: 'Máquina Telju Plate-Loaded · 4SHP01/0',
    videoUrl: '/assets/aistudio/4SHP01-0_6132af9a.mp4',
    durationSec: 8,
    coachCue:
      'Espalda firme en el respaldo, empuja al frente apretando el pectoral y controla la vuelta sin rebotar.',
    focusTag: 'Pectoral medio · Carga de discos',
  },
  {
    machineCode: 'MANC-01',
    title: 'Press Inclinado con Mancuernas',
    muscleGroup: 'Pecho',
    equipmentLabel: 'Mancuernas Iron Captain · Banco 30°',
    videoUrl: '/assets/aistudio/manc-01_afffb93f.mp4',
    durationSec: 8,
    coachCue:
      'Banco a 30 grados, escápulas pegadas al respaldo, baja despacio hasta el pecho y empuja arriba con control.',
    focusTag: 'Pectoral superior · Peso libre',
  },
  {
    machineCode: 'POL-PE01',
    title: 'Cruce de Poleas Alto (Pectoral)',
    muscleGroup: 'Pecho',
    equipmentLabel: 'Torre de Poleas Telju · 4SHO026/1',
    videoUrl: '/assets/aistudio/POL-PE01_1a0f6aa9.mp4',
    durationSec: 8,
    coachCue:
      'Da un paso firme, junta las manos delante del cuerpo apretando el pecho un segundo y abre controlado.',
    focusTag: 'Aislamiento · Tensión continua',
  },
  {
    machineCode: '4SHO013-P',
    title: 'Contractora Pectoral (Pec Deck) Shock',
    muscleGroup: 'Pecho',
    equipmentLabel: 'Máquina Telju Shock · 4SHO013-P',
    videoUrl: '/assets/aistudio/4SHO013-P_b10d2149.mp4',
    durationSec: 8,
    coachCue:
      'Mantén el pecho alto, codos semiflexionados, cierra fuerte en el centro un segundo y abre despacio.',
    focusTag: 'Contracción máxima · Placas',
  },

  // =========================================================================
  // ESPALDA — 4 vídeos oficiales Toro Coach (100% activos)
  // =========================================================================
  {
    machineCode: '4SHP05/0',
    title: 'Jalón Dorsal Convergente Telju',
    muscleGroup: 'Espalda',
    equipmentLabel: 'Máquina Telju Plate-Loaded · 4SHP05/0',
    videoUrl: '/assets/aistudio/4SHP05_0_2306e315.mp4',
    durationSec: 8,
    coachCue:
      'Saca pecho, dirige los codos hacia las costillas y estira arriba sin perder la tensión.',
    focusTag: 'Dorsal ancho · Carga de discos',
  },
  {
    machineCode: 'MANC-03',
    title: 'Remo a Una Mano con Mancuerna',
    muscleGroup: 'Espalda',
    equipmentLabel: 'Mancuernas Iron Captain · Banco plano',
    videoUrl: '/assets/aistudio/MAN-03_e741d8d3.mp4',
    durationSec: 8,
    coachCue:
      'Espalda recta, lleva el codo hacia tu cadera activando el dorsal y baja despacio.',
    focusTag: 'Unilateral · Peso libre',
  },
  {
    machineCode: 'POL-ES01',
    title: 'Jalón al Pecho en Polea Telju',
    muscleGroup: 'Espalda',
    equipmentLabel: 'Torre de Poleas Telju · POL-ES01',
    videoUrl: '/assets/aistudio/POL-ES01_941194ee.mp4',
    durationSec: 8,
    coachCue:
      'Baja los hombros antes de tirar, lleva la barra al pecho alto y sube controlando.',
    focusTag: 'Tracción vertical · Polea alta',
  },
  {
    machineCode: 'POL-ES02',
    title: 'Remo en Polea Baja',
    muscleGroup: 'Espalda',
    equipmentLabel: 'Torre de Poleas Telju · POL-ES02',
    videoUrl: '/assets/aistudio/POL-ES02_69e86adf.mp4',
    durationSec: 8,
    coachCue:
      'Torso firme sin balancearte, lleva el agarre al abdomen juntando escápulas y estira con control.',
    focusTag: 'Densidad dorsal · Polea baja',
  },

  // =========================================================================
  // HOMBRO — 4 vídeos oficiales Toro Coach (100% activos)
  // =========================================================================
  {
    machineCode: '4SHP03/0',
    title: 'Press de Hombro Convergente Telju',
    muscleGroup: 'Hombro',
    equipmentLabel: 'Máquina Telju Plate-Loaded · 4SHP03/0',
    videoUrl: '/assets/aistudio/4SHP03_0_25007081.mp4',
    durationSec: 8,
    coachCue:
      'Ajusta el asiento, core firme, empuja arriba con potencia y baja suave sin rebotar.',
    focusTag: 'Deltoides anterior · Carga de discos',
  },
  {
    machineCode: 'MANC-04',
    title: 'Press Militar con Mancuernas',
    muscleGroup: 'Hombro',
    equipmentLabel: 'Mancuernas Iron Captain · Banco vertical',
    videoUrl: '/assets/aistudio/MANC-04_30bad9e0.mp4',
    durationSec: 8,
    coachCue:
      'Espalda bien apoyada, codos ligeramente adelantados, empuja firme arriba y baja controlado hasta las orejas.',
    focusTag: 'Fuerza vertical · Peso libre',
  },
  {
    machineCode: 'MANC-05',
    title: 'Elevaciones Laterales con Mancuernas',
    muscleGroup: 'Hombro',
    equipmentLabel: 'Mancuernas Iron Captain · MANC-05',
    videoUrl: '/assets/aistudio/MANC-05_e763c4d2.mp4',
    durationSec: 8,
    coachCue:
      'Sube guiando con el codo hasta la altura del hombro y baja frenando dos segundos.',
    focusTag: 'Deltoides lateral · Aislamiento',
  },
  {
    machineCode: 'POL-HO02',
    title: 'Face Pull en Polea Alta',
    muscleGroup: 'Hombro',
    equipmentLabel: 'Torre de Poleas Telju · Cuerda',
    videoUrl: '/assets/aistudio/POL-HO02_6e60a8c2.mp4',
    durationSec: 8,
    coachCue:
      'Lleva la cuerda hacia tu frente separando las manos, junta escápulas atrás y controla el regreso.',
    focusTag: 'Deltoides posterior · Salud escapular',
  },

  // =========================================================================
  // BRAZOS — 1 vídeo oficial Toro Coach ya cargado
  // =========================================================================
  {
    machineCode: 'MANC-06',
    title: 'Curl Martillo con Mancuernas',
    muscleGroup: 'Brazos',
    equipmentLabel: 'Mancuernas Iron Captain · MANC-06',
    videoUrl: '/assets/aistudio/torocurlmartillo_5e38ae33.mp4',
    durationSec: 8,
    coachCue:
      'Palmas enfrentadas, codos pegados al cuerpo, sube alternando sin balancearte y controla cada bajada.',
    focusTag: 'Bíceps y braquial · Peso libre',
  },
];

export const MUSCLE_GROUP_VIDEO_SHOWCASES: MuscleGroupVideoShowcase[] = [
  {
    id: 'pecho',
    muscleGroup: 'Pecho',
    headline: 'Pecho',
    subtitle: 'Telju Convergente · Mancuernas · Polea · Pec Deck',
    synopsis:
      'Domina los 4 ejercicios clave de empuje y aislamiento pectoral con el Toro Coach en sala FitnessDreams: trayectoria, escápulas y control excéntrico en 8 segundos.',
    coverImage: '/src/assets/images/toro_grupo_pecho_1797081061417.jpg',
    objectPosition: '50% 24%',
    plannedCodes: ['4SHP01/0', 'MANC-01', 'POL-PE01', '4SHO013-P'],
  },
  {
    id: 'espalda',
    muscleGroup: 'Espalda',
    headline: 'Espalda',
    subtitle: 'Jalón Dorsal Telju · Remo Mancuerna · Jalón Pecho · Polea Baja',
    synopsis:
      'Técnica exacta de tracción vertical y horizontal en torres Telju y peso libre para activar dorsal ancho y cintura escapular sin sobrecargar lumbares.',
    coverImage: '/src/assets/images/toro_grupo_espalda_1797081062246.jpg',
    objectPosition: '50% 20%',
    plannedCodes: ['4SHP05/0', 'MANC-03', 'POL-ES01', 'POL-ES02'],
  },
  {
    id: 'hombro',
    muscleGroup: 'Hombro',
    headline: 'Hombro',
    subtitle: 'Press Militar · Laterales · Face Pull · Hombro Telju',
    synopsis:
      'Estabilidad escapular y recorrido limpio en los 4 básicos de deltoides anterior, lateral y posterior para hombros fuertes y sanos.',
    coverImage: '/assets/aistudio/toro-coach-fitnessdreams_658b2946.jpg',
    objectPosition: '50% 18%',
    plannedCodes: ['MANC-04', 'MANC-05', 'POL-HO02', '4SHP03/0'],
  },
  {
    id: 'brazos',
    muscleGroup: 'Brazos',
    headline: 'Brazos',
    subtitle: 'Curl Martillo · Tríceps Cuerda · Bíceps Polea · Press Francés',
    synopsis:
      'Codos fijos y tensión continua en bíceps y tríceps con mancuernas Iron Captain, barra Z y poleas Telju sin balanceos innecesarios.',
    coverImage: '/src/assets/images/toro_grupo_brazos_1797081062834.jpg',
    objectPosition: '50% 20%',
    plannedCodes: ['MANC-06', 'POL-BR01', 'POL-BR02', 'BARR-06'],
  },
  {
    id: 'cuadriceps',
    muscleGroup: 'Cuádriceps',
    headline: 'Cuádriceps',
    subtitle: 'Prensa 45° · Jaca Telju · Extensión · Sentadilla Goblet',
    synopsis:
      'Biomecánica de tren inferior en maquinaria de carga de discos Telju y peso libre: colocación de pies, profundidad y empuje seguro.',
    coverImage: '/src/assets/images/toro_grupo_cuadriceps_1797081063092.jpg',
    objectPosition: '50% 22%',
    plannedCodes: ['4SHO053/0', '4SHO055/0', '4SHO050/2', 'MANC-09'],
  },
  {
    id: 'gluteo-femoral',
    muscleGroup: 'Glúteo / Femoral',
    headline: 'Glúteo / Femoral',
    subtitle: 'Glute-Up Telju · Peso Muerto Rumano · Búlgaras · Patada Polea',
    synopsis:
      'Bisagra de cadera, retroversión pélvica y control en la pausa superior para sacar el máximo partido al Glute-Up y peso libre.',
    coverImage: '/src/assets/images/toro_grupo_gluteo_1797081064179.jpg',
    objectPosition: '50% 26%',
    plannedCodes: ['4SHP10/0', 'MANC-08', 'MANC-07', 'POL-GL01'],
  },
  {
    id: 'core-funcional',
    muscleGroup: 'Core / Funcional',
    headline: 'Core / Funcional',
    subtitle: 'Crunch Polea · Press Pallof · Farmer Walk · Kettlebell Swing',
    synopsis:
      'Trabajo abdominal real de flexión, antirrotación y potencia de cadera en nuestra zona funcional y torres de poleas Telju.',
    coverImage: '/src/assets/images/toro_grupo_core_1797081065569.jpg',
    objectPosition: '50% 24%',
    plannedCodes: ['POL-CO01', 'POL-CO02', 'MANC-12', '1DIS0138'],
  },
];

function normalizeMachineCodeKey(code: string): string {
  return code
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '')
    .replace(/[-/]/g, '');
}

const VIDEO_BY_NORMALIZED_CODE = new Map<string, ExerciseVideoAsset>(
  EXERCISE_VIDEOS.map((asset) => [normalizeMachineCodeKey(asset.machineCode), asset])
);

export function getExerciseVideoByCode(machineCode?: string | null): ExerciseVideoAsset | undefined {
  if (!machineCode) return undefined;
  return VIDEO_BY_NORMALIZED_CODE.get(normalizeMachineCodeKey(machineCode));
}

export function getExerciseVideosByMuscleGroup(
  muscleGroup: MuscleGroup
): ExerciseVideoAsset[] {
  return EXERCISE_VIDEOS.filter((v) => v.muscleGroup === muscleGroup);
}

export function countRoutineVideos(routine?: Pick<CoachRoutine, 'exercises'> | null): number {
  if (!routine) return 0;
  return routine.exercises.reduce(
    (count, ex) => (getExerciseVideoByCode(ex.machineCode) ? count + 1 : count),
    0
  );
}

export function buildMuscleGroupMorphScenes(): ReadingScene[] {
  return MUSCLE_GROUP_VIDEO_SHOWCASES.map((group) => {
    const readyVideos = getExerciseVideosByMuscleGroup(group.muscleGroup);
    const totalPlanned = group.plannedCodes.length;
    const isComplete = readyVideos.length >= totalPlanned;

    return {
      id: group.id,
      src: group.coverImage,
      alt: `${group.headline} · Técnica Toro Coach FitnessDreams`,
      objectPosition: group.objectPosition,
      caption:
        readyVideos.length > 0
          ? `${group.headline} · ${readyVideos.length}/${totalPlanned} vídeos activos`
          : `${group.headline} · Próximamente`,
      title: group.headline,
      author: group.subtitle,
      synopsis: group.synopsis,
      resumeLabel:
        readyVideos.length > 0
          ? `Ver ${readyVideos.length} vídeo${readyVideos.length === 1 ? '' : 's'}`
          : 'Ver plan del grupo',
      stats: [
        {
          value: `${readyVideos.length}/${totalPlanned}`,
          label: 'Vídeos Toro',
        },
        {
          value: '8 seg',
          label: 'Con audio',
        },
        {
          value: isComplete ? 'Activo' : readyVideos.length > 0 ? 'Parcial' : 'En rodaje',
          label: 'Estado',
        },
        {
          value: 'Telju + Libre',
          label: 'Sala Real',
          restOnly: true,
        },
      ],
    };
  });
}

export interface PlannedGroupExerciseItem {
  code: string;
  name: string;
  equipmentLabel: string;
  tip: string;
  video?: ExerciseVideoAsset;
}

export function getPlannedExercisesForGroup(
  group: MuscleGroupVideoShowcase
): PlannedGroupExerciseItem[] {
  return group.plannedCodes.map((code) => {
    const video = getExerciseVideoByCode(code);
    const machine = getMachineByCode(code);
    return {
      code,
      name: video?.title ?? machine?.name ?? code,
      equipmentLabel:
        video?.equipmentLabel ??
        (machine ? `${machine.category} · ${machine.code}` : code),
      tip: video?.coachCue ?? machine?.tip ?? 'Controla la técnica y el tempo en cada repetición.',
      video,
    };
  });
}

export function buildVideoExercisesForMuscleGroup(
  muscleGroup: MuscleGroup
): CoachRoutineExercise[] {
  const videos = getExerciseVideosByMuscleGroup(muscleGroup);
  return videos.map((video) => {
    const machine = getMachineByCode(video.machineCode);
    const equipmentType =
      machine?.category === 'Polea'
        ? 'Polea'
        : machine?.category === 'Mancuernas y Barra'
          ? 'Mancuernas y Barra'
          : 'Máquinas Telju';
    const suggestedWeightKg =
      equipmentType === 'Mancuernas y Barra'
        ? 22
        : equipmentType === 'Polea'
          ? 20
          : machine?.isPlateLoaded
            ? 60
            : 45;

    return {
      machineCode: video.machineCode,
      exerciseName: machine?.name ?? video.title,
      muscleGroup: video.muscleGroup,
      equipmentType,
      targetSets: 4,
      repScheme: 'fijas',
      targetReps: equipmentType === 'Polea' ? '12-15' : '10-12',
      suggestedWeightKg,
      intensityLabel: 'Alta (RPE 8 · RIR 2)',
      restSeconds: equipmentType === 'Polea' ? 60 : 90,
      note: video.coachCue,
    };
  });
}

export function buildFolderSheetsForGroup(
  group: MuscleGroupVideoShowcase
): FolderSheet[] {
  return getPlannedExercisesForGroup(group).map((item) => ({
    id: `${group.id}-${item.code}`,
    image: group.coverImage,
    videoUrl: item.video?.videoUrl,
    alt: `${item.name} · Toro Coach FitnessDreams`,
    code: item.code,
    title: item.name,
    detail: item.video?.focusTag ?? item.equipmentLabel,
    durationSec: item.video?.durationSec ?? 8,
    hasVideo: Boolean(item.video),
  }));
}
