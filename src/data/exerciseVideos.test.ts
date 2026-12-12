import test from 'node:test';
import assert from 'node:assert/strict';
import {
  EXERCISE_VIDEOS,
  MUSCLE_GROUP_VIDEO_SHOWCASES,
  buildMuscleGroupMorphScenes,
  countRoutineVideos,
  getExerciseVideoByCode,
  getExerciseVideosByMuscleGroup,
  getPlannedExercisesForGroup,
} from './exerciseVideos';

test('resolves all 4 Pecho videos with exact and normalized machine codes', () => {
  const pechoVideos = getExerciseVideosByMuscleGroup('Pecho');
  assert.equal(pechoVideos.length, 4);

  const pressConvergente = getExerciseVideoByCode('4SHP01/0');
  assert.ok(pressConvergente);
  assert.equal(pressConvergente.videoUrl, '/assets/aistudio/4SHP01-0_6132af9a.mp4');

  // Hyphen / lowercase variants resolve to the exact same asset
  assert.equal(getExerciseVideoByCode('4shp01-0')?.machineCode, '4SHP01/0');
  assert.equal(getExerciseVideoByCode('manc-01')?.machineCode, 'MANC-01');
  assert.equal(getExerciseVideoByCode('POL-PE01')?.machineCode, 'POL-PE01');
  assert.equal(getExerciseVideoByCode('4SHO013-P')?.machineCode, '4SHO013-P');
  assert.equal(getExerciseVideoByCode('UNKNOWN-99'), undefined);
});

test('counts available Toro videos inside a Coach routine accurately', () => {
  const count = countRoutineVideos({
    exercises: [
      {
        machineCode: 'MANC-01',
        targetSets: 4,
        targetReps: '10',
        suggestedWeightKg: 24,
        restSeconds: 90,
      },
      {
        machineCode: 'POL-PE01',
        targetSets: 3,
        targetReps: '15',
        suggestedWeightKg: 18,
        restSeconds: 60,
      },
      {
        machineCode: '4SHO073/0',
        targetSets: 4,
        targetReps: '8',
        suggestedWeightKg: 60,
        restSeconds: 120,
      },
    ],
  });

  assert.equal(count, 2);
});

test('builds ReadingMorphCard scenes for all 7 strength muscle groups', () => {
  const scenes = buildMuscleGroupMorphScenes();
  assert.equal(scenes.length, 7);
  assert.equal(scenes[0].id, 'pecho');
  assert.equal(scenes[0].stats?.[0].value, '4/4');
  assert.equal(scenes[0].stats?.[2].value, 'Activo');

  const pechoShowcase = MUSCLE_GROUP_VIDEO_SHOWCASES[0];
  const planned = getPlannedExercisesForGroup(pechoShowcase);
  assert.equal(planned.length, 4);
  assert.ok(planned.every((item) => Boolean(item.video)));
  assert.ok(EXERCISE_VIDEOS.every((v) => v.videoUrl.startsWith('/assets/aistudio/')));

  // Every muscle group card has its own distinct Toro exercise image
  const uniqueCovers = new Set(MUSCLE_GROUP_VIDEO_SHOWCASES.map((g) => g.coverImage));
  assert.equal(uniqueCovers.size, 7);
});

test('builds ready-to-send Coach routine exercises from a muscle group active videos', async () => {
  const { buildVideoExercisesForMuscleGroup } = await import('./exerciseVideos');
  const pechoPreset = buildVideoExercisesForMuscleGroup('Pecho');
  assert.equal(pechoPreset.length, 4);
  assert.equal(countRoutineVideos({ exercises: pechoPreset }), 4);
  assert.ok(pechoPreset.every((ex) => ex.targetSets === 4 && ex.restSeconds >= 60));

  const brazosPreset = buildVideoExercisesForMuscleGroup('Brazos');
  assert.equal(brazosPreset.length, 1);
  assert.equal(brazosPreset[0].machineCode, 'MANC-06');
});

test('builds 4 FrostedFolderLookbook sheets for every muscle group including all 4 active Espalda videos', async () => {
  const { buildFolderSheetsForGroup, buildVideoExercisesForMuscleGroup } = await import('./exerciseVideos');
  for (const group of MUSCLE_GROUP_VIDEO_SHOWCASES) {
    const sheets = buildFolderSheetsForGroup(group);
    assert.equal(sheets.length, 4, `${group.headline} should have 4 sheets`);
    assert.ok(sheets.every((s) => s.image === group.coverImage && Boolean(s.code) && Boolean(s.title)));
  }

  const pechoSheets = buildFolderSheetsForGroup(MUSCLE_GROUP_VIDEO_SHOWCASES[0]);
  assert.equal(pechoSheets.filter((s) => s.hasVideo).length, 4);

  const espaldaShowcase = MUSCLE_GROUP_VIDEO_SHOWCASES.find((g) => g.id === 'espalda');
  assert.ok(espaldaShowcase);
  const espaldaSheets = buildFolderSheetsForGroup(espaldaShowcase);
  assert.deepEqual(
    espaldaSheets.map((s) => s.code),
    ['4SHP05/0', 'MANC-03', 'POL-ES01', 'POL-ES02']
  );
  assert.equal(espaldaSheets.filter((s) => s.hasVideo).length, 4);
  assert.equal(getExerciseVideoByCode('4SHP05/0')?.videoUrl, '/assets/aistudio/4SHP05_0_2306e315.mp4');
  assert.equal(getExerciseVideoByCode('MANC-03')?.videoUrl, '/assets/aistudio/MAN-03_e741d8d3.mp4');
  assert.equal(getExerciseVideoByCode('POL-ES01')?.videoUrl, '/assets/aistudio/POL-ES01_941194ee.mp4');
  assert.equal(getExerciseVideoByCode('POL-ES02')?.videoUrl, '/assets/aistudio/POL-ES02_69e86adf.mp4');

  const espaldaPreset = buildVideoExercisesForMuscleGroup('Espalda');
  assert.equal(espaldaPreset.length, 4);
  assert.equal(countRoutineVideos({ exercises: espaldaPreset }), 4);

  const hombroShowcase = MUSCLE_GROUP_VIDEO_SHOWCASES.find((g) => g.id === 'hombro');
  assert.ok(hombroShowcase);
  const hombroSheets = buildFolderSheetsForGroup(hombroShowcase);
  assert.equal(hombroSheets.filter((s) => s.hasVideo).length, 4);
  assert.equal(getExerciseVideoByCode('4SHP03/0')?.videoUrl, '/assets/aistudio/4SHP03_0_25007081.mp4');
  assert.equal(getExerciseVideoByCode('MANC-04')?.videoUrl, '/assets/aistudio/MANC-04_30bad9e0.mp4');
  assert.equal(getExerciseVideoByCode('MANC-05')?.videoUrl, '/assets/aistudio/MANC-05_e763c4d2.mp4');
  assert.equal(getExerciseVideoByCode('POL-HO02')?.videoUrl, '/assets/aistudio/POL-HO02_6e60a8c2.mp4');

  const hombroPreset = buildVideoExercisesForMuscleGroup('Hombro');
  assert.equal(hombroPreset.length, 4);
  assert.equal(countRoutineVideos({ exercises: hombroPreset }), 4);
});



