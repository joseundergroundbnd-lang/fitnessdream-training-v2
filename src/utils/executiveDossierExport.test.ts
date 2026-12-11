import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RELIABILITY_GUARANTEES,
  RELIABILITY_SCALING_TIERS,
  buildCommercialClientDossierHtml,
  buildInternalLaunchDossierHtml,
  calculateCommercialSimulation,
} from './executiveDossierExport';

test('commercial simulation calculates accurate 1-year and 3-year figures', () => {
  const sim10 = calculateCommercialSimulation('saas-mensual', 10);
  assert.equal(sim10.clubs, 10);
  assert.equal(sim10.monthlyRecurringEur, 2190);
  assert.equal(sim10.year1GrossEur, 790 * 10 + 2190 * 12);
  assert.equal(sim10.year3GrossEur, 790 * 10 + 2190 * 36);
  assert.ok(sim10.grossMarginPct >= 85, `Expected margin >= 85%, got ${sim10.grossMarginPct}%`);

  const simSingle = calculateCommercialSimulation('pago-unico', 5);
  assert.equal(simSingle.monthlyRecurringEur, 0);
  assert.equal(simSingle.year1CloudCostEur, 0);
  assert.equal(simSingle.year1GrossEur, 5200 * 5 + 480 * 5);
});

test('internal direction dossier includes January costs, high-load reliability scaling, and calculator', () => {
  const html = buildInternalLaunchDossierHtml({ simulatedClubs: 15 });

  assert.match(html, /DOCUMENTO INTERNO DE DIRECCIÓN/i);
  assert.match(html, /Vercel Pro/i);
  assert.match(html, /Firebase Blaze/i);
  assert.match(html, /~127 €/);
  assert.match(html, /Hasta 350 socios/i);
  assert.match(html, /1\.000 – 3\.000 socios/i);
  assert.match(html, /caché local/i);
  assert.match(html, /15 gimnasios clientes/i);
  assert.equal(RELIABILITY_SCALING_TIERS.length, 3);
  assert.equal(RELIABILITY_GUARANTEES.length, 4);
  assert.doesNotMatch(html, /\bSaaS\b/i);
});

test('commercial client dossier is 100% clean of internal costs, margins, Javi, and SaaS jargon', () => {
  const html = buildCommercialClientDossierHtml();

  // Must include the 6 apps and 5 Toro avatars
  assert.match(html, /01 · APP DE DIRECCIÓN, RECEPCIÓN Y TPV/i);
  assert.match(html, /02 · APP DE SOCIOS/i);
  assert.match(html, /03 · APP COACHES DE SALA/i);
  assert.match(html, /04 · APP EXCLUSIVA JIU-JITSU/i);
  assert.match(html, /05 · APP EXCLUSIVA BOXEO/i);
  assert.match(html, /06 · APP KIOSCO LECTOR QR/i);
  assert.match(html, /Suscripción Mensual Todo Incluido/i);
  assert.match(html, /Licencia Pago Único/i);
  assert.match(html, /Modelo Híbrido/i);

  // Must NOT leak any internal costs, margins, Javi, or SaaS jargon
  assert.doesNotMatch(html, /Vercel/i);
  assert.doesNotMatch(html, /Firebase/i);
  assert.doesNotMatch(html, /Codemagic/i);
  assert.doesNotMatch(html, /127 €/i);
  assert.doesNotMatch(html, /10–25 €\/mes/i);
  assert.doesNotMatch(html, /margen/i);
  assert.doesNotMatch(html, /Javi/i);
  assert.doesNotMatch(html, /\bSaaS\b/i);
  assert.doesNotMatch(html, /CONFIDENCIAL/i);
});
