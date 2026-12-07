import assert from 'node:assert/strict';
import test from 'node:test';
import { GYM_ZONES } from '../data/teljuCatalog';
import {
  PEKE_GYM_MANDATORY_WARNING,
  TORO_PROMO_VIDEO_CHAPTERS,
  TORO_PROMO_VOICE_STYLE,
  ZONE_SIGNAGE_SPECS,
  getZoneSignageSpec,
} from './zoneSignageCatalog';

test('ZONE_SIGNAGE_SPECS covers every single gym zone with sequential badges 01..09', () => {
  assert.equal(ZONE_SIGNAGE_SPECS.length, 9);
  assert.equal(GYM_ZONES.length, 9);

  const specIds = new Set(ZONE_SIGNAGE_SPECS.map((s) => s.zoneId));
  for (const zone of GYM_ZONES) {
    assert.ok(specIds.has(zone.id), `Missing signage spec for zone ${zone.id}`);
  }

  ZONE_SIGNAGE_SPECS.forEach((spec, idx) => {
    assert.equal(spec.badgeNumber, `0${idx + 1}`);
    assert.ok(spec.vinylTitle.length > 4);
    assert.ok(spec.keyHighlights.length >= 3);
    assert.ok(spec.memberRules.length >= 3);
    assert.ok(spec.avatarFileName.endsWith('.jpg'));
  });
});

test('Giant wall map splits side legends cleanly into left (5) and right (4) flanks', () => {
  const left = ZONE_SIGNAGE_SPECS.filter((s) => s.legendSide === 'left');
  const right = ZONE_SIGNAGE_SPECS.filter((s) => s.legendSide === 'right');
  assert.equal(left.length, 5);
  assert.equal(right.length, 4);
});

test('Peke Gym signage enforces mandatory no-monitor parental supervision warning', () => {
  const peke = getZoneSignageSpec('peke-gym');
  assert.equal(peke.zoneId, 'peke-gym');
  assert.equal(peke.mandatoryWarning, PEKE_GYM_MANDATORY_WARNING);
  assert.match(peke.mandatoryWarning ?? '', /sin monitor/i);
  assert.match(peke.mandatoryWarning ?? '', /vigilancia/i);
});

test('Toro promo video script covers Intro + all 9 zones + Outro in Castilian Spanish with 2 shots each', () => {
  assert.equal(TORO_PROMO_VIDEO_CHAPTERS.length, 11);
  assert.match(TORO_PROMO_VOICE_STYLE, /Castilian Spanish/i);
  assert.match(TORO_PROMO_VOICE_STYLE, /zero Latin American/i);

  const chapterZoneIds = new Set(
    TORO_PROMO_VIDEO_CHAPTERS.map((c) => c.zoneId).filter(Boolean)
  );
  for (const zone of GYM_ZONES) {
    assert.ok(chapterZoneIds.has(zone.id), `Promo video missing chapter for zone ${zone.id}`);
  }

  for (const chapter of TORO_PROMO_VIDEO_CHAPTERS) {
    assert.ok(chapter.shotATitle.length > 4);
    assert.ok(chapter.shotBTitle.length > 4);
    assert.equal(chapter.shotBMachines.length, 3);
    assert.ok(chapter.narrationText.length > 60);
  }

  // Cardio chapter must explicitly have Toro presenting on a bike before showing machines
  const cardioChapter = TORO_PROMO_VIDEO_CHAPTERS.find((c) => c.zoneId === 'cardio');
  assert.ok(cardioChapter);
  assert.match(cardioChapter.narrationText, /bici/i);
  assert.match(cardioChapter.narrationText, /cintas/i);

  // Peke Gym chapter must mention parental supervision & no monitor
  const pekeChapter = TORO_PROMO_VIDEO_CHAPTERS.find((c) => c.zoneId === 'peke-gym');
  assert.ok(pekeChapter);
  assert.match(pekeChapter.narrationText, /sin monitor/i);
  assert.match(pekeChapter.narrationText, /vigilancia/i);
});
