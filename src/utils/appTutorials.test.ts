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
  assert.equal(resolveTutorialAppKey('coach-miguel'), 'coach');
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
  assert.equal(getAppTutorialAsset('coach-miguel').accentColor, 'cyan');
});

test('lector-qr tutorial asset configures Tera HW0001 HD Enceladus video, poster, and 7 timestamped chapters', () => {
  assert.equal(resolveTutorialAppKey('lector-qr'), 'lector-qr');
  const scannerAsset = getAppTutorialAsset('lector-qr');
  assert.equal(scannerAsset.voiceName, 'Enceladus');
  assert.equal(scannerAsset.videoAspect, '16:9');
  assert.equal(scannerAsset.hasPdf, false);
  assert.equal(
    scannerAsset.videoUrl,
    '/dossier/Video-Instalacion-Lector-QR-Tera-HW0001-Enceladus.mp4'
  );
  assert.equal(
    scannerAsset.videoFallbackUrl,
    '/dossier/Video-Instalacion-Lector-QR-Tera-HW0001-Enceladus.webm'
  );
  assert.equal(scannerAsset.videoPosterUrl, '/dossier/lector-qr-video-poster.png');
  assert.equal(scannerAsset.chapters.length, 7);
  let prev = -1;
  for (const ch of scannerAsset.chapters) {
    assert.equal(typeof ch.startSeconds, 'number');
    assert.ok((ch.startSeconds ?? -1) > prev);
    prev = ch.startSeconds ?? prev;
  }
});
