import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isLikelyHardwareScannerBurst,
  looksLikeFitnessDreamsQrPayload,
  normalizeHardwareQrScan,
} from './qrScannerHid';

test('normalizeHardwareQrScan preserves canonical member and staff QR payloads', () => {
  assert.equal(
    normalizeHardwareQrScan('FD:MEMBER:pilot_unai|FD-0003\r\n'),
    'FD:MEMBER:pilot_unai|FD-0003'
  );
  assert.equal(
    normalizeHardwareQrScan('FD:STAFF:emp-javi|Javi Busta\n'),
    'FD:STAFF:emp-javi|Javi Busta'
  );
  assert.equal(normalizeHardwareQrScan('FD-0042'), 'FD-0042');
});

test('normalizeHardwareQrScan auto-heals Spanish keyboard HID corruption from Tera HW0001 US default layout', () => {
  // Windows ES: `:` -> `Ñ`, `_` -> `?`, `|` -> `Ç`, `-` -> `'`
  assert.equal(
    normalizeHardwareQrScan("FDÑMEMBERÑpilot?unaiÇFD'0003"),
    'FD:MEMBER:pilot_unai|FD-0003'
  );
  // macOS ES pipe variant `}` or `>`
  assert.equal(
    normalizeHardwareQrScan("FDÑMEMBERÑuid?99812}FD'0042"),
    'FD:MEMBER:uid_99812|FD-0042'
  );
  // Staff QR with Spanish keyboard punctuation mangling
  assert.equal(
    normalizeHardwareQrScan("FDÑSTAFFÑemp'javiÇJavi Busta"),
    'FD:STAFF:emp-javi|Javi Busta'
  );
  // Direct short code with hyphen -> apostrophe
  assert.equal(normalizeHardwareQrScan("FD'0001"), 'FD-0001');
});

test('normalizeHardwareQrScan heals Caps Lock inversion during HID scan', () => {
  assert.equal(
    normalizeHardwareQrScan("fdñmemberñPILOT?UNAIçfd'0003"),
    'FD:MEMBER:pilot_unai|FD-0003'
  );
  assert.equal(normalizeHardwareQrScan("fd'0012"), 'FD-0012');
});

test('looksLikeFitnessDreamsQrPayload identifies valid and Spanish-mangled FitnessDreams QR payloads', () => {
  assert.equal(looksLikeFitnessDreamsQrPayload('FD:MEMBER:uid_1|FD-0001'), true);
  assert.equal(looksLikeFitnessDreamsQrPayload("FDÑMEMBERÑuid?1ÇFD'0001"), true);
  assert.equal(looksLikeFitnessDreamsQrPayload("FDÑSTAFFÑemp'joelÇJoel"), true);
  assert.equal(looksLikeFitnessDreamsQrPayload("FD'0007"), true);
  assert.equal(looksLikeFitnessDreamsQrPayload('unai'), false);
  assert.equal(looksLikeFitnessDreamsQrPayload('cuota mensual'), false);
});

test('isLikelyHardwareScannerBurst distinguishes fast HID scanner bursts from human typing', () => {
  // Fast hardware scan: 16 chars at 12ms intervals
  const fastBurst = Array.from({ length: 16 }, (_, i) => 1000 + i * 12);
  assert.equal(isLikelyHardwareScannerBurst(fastBurst), true);

  // Slow human typing: 12 chars at 140ms intervals
  const slowHuman = Array.from({ length: 12 }, (_, i) => 1000 + i * 140);
  assert.equal(isLikelyHardwareScannerBurst(slowHuman), false);

  // Too short
  assert.equal(isLikelyHardwareScannerBurst([1000, 1010, 1020]), false);
});
