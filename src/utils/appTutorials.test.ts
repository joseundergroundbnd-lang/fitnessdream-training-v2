import test from 'node:test';
import assert from 'node:assert/strict';
import {
  APP_TUTORIALS,
  getAppTutorialAsset,
  resolveTutorialAppKey,
} from './appTutorials';

test('resolveTutorialAppKey maps standalone app IDs to their dedicated tutorial without leakage', () => {
  assert.equal(resolveTutorialAppKey('socio'), 'socio');
  assert.equal(resolveTutorialAppKey('coach-javi'), 'coach');
  assert.equal(resolveTutorialAppKey('coach-joel'), 'coach');
  assert.equal(resolveTutorialAppKey('direccion'), 'direccion');
});

test('each app tutorial has distinct video, PDF, poster, previews, Enceladus voice, and 5 chapters', () => {
  const keys = ['socio', 'coach', 'direccion'] as const;
  const videoUrls = new Set<string>();
  const pdfUrls = new Set<string>();

  for (const key of keys) {
    const asset = APP_TUTORIALS[key];
    assert.equal(asset.voiceName, 'Enceladus');
    assert.equal(asset.chapters.length, 5);
    assert.equal(asset.pdfPreviewUrls.length, 3);
    assert.ok(asset.videoUrl.startsWith('/dossier/') && asset.videoUrl.endsWith('.webm'));
    assert.ok(asset.pdfUrl.startsWith('/dossier/') && asset.pdfUrl.endsWith('.pdf'));
    videoUrls.add(asset.videoUrl);
    pdfUrls.add(asset.pdfUrl);
  }

  assert.equal(videoUrls.size, 3);
  assert.equal(pdfUrls.size, 3);
});

test('getAppTutorialAsset returns matching gold theme for direccion and cyan for socio and coaches', () => {
  assert.equal(getAppTutorialAsset('direccion').accentColor, 'gold');
  assert.equal(getAppTutorialAsset('socio').accentColor, 'cyan');
  assert.equal(getAppTutorialAsset('coach-javi').accentColor, 'cyan');
  assert.equal(getAppTutorialAsset('coach-joel').accentColor, 'cyan');
});
