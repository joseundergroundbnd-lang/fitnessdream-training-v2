import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  buildStandaloneInstallUrl,
  getStandaloneAppConfig,
  resolveStandaloneAppConfigFromSearch,
  resolveStandaloneAppId,
} from './appIdentity';

test('resolves all 4 standalone connected apps strictly from URL query params', () => {
  assert.equal(resolveStandaloneAppId(''), 'socio');
  assert.equal(resolveStandaloneAppId('?autostart=1'), 'socio');
  assert.equal(resolveStandaloneAppId('?mode=coach-javi'), 'coach-javi');
  assert.equal(resolveStandaloneAppId('?mode=coach-joel'), 'coach-joel');
  assert.equal(resolveStandaloneAppId('?mode=coach-miguel'), 'coach-miguel');
  assert.equal(resolveStandaloneAppId('?mode=direccion'), 'direccion');
  assert.equal(resolveStandaloneAppId('?mode=lector'), 'lector');
  assert.equal(resolveStandaloneAppId('?mode=coach&coach=joel'), 'coach-joel');
  assert.equal(resolveStandaloneAppId('?mode=coach&coach=miguel'), 'coach-miguel');
  assert.equal(resolveStandaloneAppId('?mode=coach'), 'coach-javi');
});

test('App Socio is completely isolated from staff tools and uses the blue pedestal icon', () => {
  const socio = resolveStandaloneAppConfigFromSearch('');
  assert.equal(socio.appId, 'socio');
  assert.equal(socio.isStaffApp, false);
  assert.equal(socio.allowReceptionKit, false);
  assert.equal(socio.lockedCoachId, null);
  assert.equal(socio.manifestHref, '/manifest.webmanifest');
  assert.equal(socio.appleTouchIconHref, '/icon-pedestal-180.png');
  assert.equal(socio.shortName, 'Training');
  assert.ok(socio.shortName.length <= 12);
});

test('Coach Javi and Coach Joel apps are locked to each coach with their own photo icons and manifests', () => {
  const javi = resolveStandaloneAppConfigFromSearch('?mode=coach-javi');
  assert.equal(javi.lockedCoachId, 'coach-javi');
  assert.equal(javi.manifestHref, '/manifest-coach-javi.webmanifest');
  assert.equal(javi.appleTouchIconHref, '/icon-coach-javi-180.png');
  assert.equal(javi.icon192Href, '/icon-coach-javi-192.png');
  assert.equal(javi.allowReceptionKit, false);
  assert.equal(
    buildStandaloneInstallUrl('coach-javi', 'http://localhost:3000'),
    'https://fitnessdream-training.vercel.app/?mode=coach-javi'
  );

  const joel = resolveStandaloneAppConfigFromSearch('?mode=coach-joel');
  assert.equal(joel.lockedCoachId, 'coach-joel');
  assert.equal(joel.manifestHref, '/manifest-coach-joel.webmanifest');
  assert.equal(joel.appleTouchIconHref, '/icon-coach-joel-180.png');
  assert.equal(joel.icon192Href, '/icon-coach-joel-192.png');
  assert.equal(joel.allowReceptionKit, false);
  assert.equal(
    buildStandaloneInstallUrl('coach-joel', 'http://localhost:3000'),
    'https://fitnessdream-training.vercel.app/?mode=coach-joel'
  );

  const miguel = resolveStandaloneAppConfigFromSearch('?mode=coach-miguel');
  assert.equal(miguel.lockedCoachId, 'coach-miguel');
  assert.equal(miguel.manifestHref, '/manifest-coach-miguel.webmanifest');
  assert.equal(miguel.appleTouchIconHref, '/icon-coach-miguel-180.png');
  assert.equal(miguel.icon192Href, '/icon-coach-miguel-192.png');
  assert.equal(miguel.allowReceptionKit, false);
  assert.equal(
    buildStandaloneInstallUrl('coach-miguel', 'http://localhost:3000'),
    'https://fitnessdream-training.vercel.app/?mode=coach-miguel'
  );
});

test('Dirección app uses the golden dumbbell pedestal icon, dedicated manifest, and enables reception kit', () => {
  const dir = getStandaloneAppConfig('direccion');
  assert.equal(dir.manifestHref, '/manifest-direccion.webmanifest');
  assert.equal(dir.appleTouchIconHref, '/icon-direccion-180.png');
  assert.equal(dir.icon192Href, '/icon-direccion-192.png');
  assert.equal(dir.allowReceptionKit, true);
  assert.equal(dir.shortName, 'Dirección');
  assert.ok(dir.shortName.length <= 12);
  assert.equal(
    buildStandaloneInstallUrl('direccion', 'http://localhost:3000'),
    'https://fitnessdream-training.vercel.app/?mode=direccion'
  );
});

test('all dedicated web manifests and PNG icons exist on disk and declare distinct start_url & id', () => {
  const manifestFiles = [
    { file: 'manifest-coach-javi.webmanifest', expectedStart: '/?mode=coach-javi' },
    { file: 'manifest-coach-joel.webmanifest', expectedStart: '/?mode=coach-joel' },
    { file: 'manifest-coach-miguel.webmanifest', expectedStart: '/?mode=coach-miguel' },
    { file: 'manifest-direccion.webmanifest', expectedStart: '/?mode=direccion' },
  ];

  for (const item of manifestFiles) {
    const fullPath = path.join(process.cwd(), 'public', item.file);
    assert.ok(fs.existsSync(fullPath), `Missing ${item.file}`);
    const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8'));
    assert.equal(parsed.id, item.expectedStart);
    assert.equal(parsed.start_url, item.expectedStart);
    assert.equal(parsed.display, 'standalone');
    assert.ok(parsed.short_name.length <= 12);
    assert.ok(Array.isArray(parsed.icons) && parsed.icons.length >= 3);

    for (const icon of parsed.icons) {
      const iconPath = path.join(process.cwd(), 'public', icon.src.replace(/^\//, ''));
      assert.ok(fs.existsSync(iconPath), `Missing icon asset ${icon.src}`);
    }
  }

  for (const appleIcon of [
    'icon-pedestal-180.png',
    'icon-coach-javi-180.png',
    'icon-coach-joel-180.png',
    'icon-coach-miguel-180.png',
    'icon-direccion-180.png',
  ]) {
    assert.ok(
      fs.existsSync(path.join(process.cwd(), 'public', appleIcon)),
      `Missing iOS apple-touch-icon ${appleIcon}`
    );
  }
});
