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
});
