import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CURRENT_PRIVACY_POLICY_VERSION,
  buildMemberDataPortabilityExport,
  buildPrintableRgpdConsentSheetHtml,
  computeArcoDeadlineIso,
  createPrivacyConsentsRecord,
  escapeHtmlText,
  formatShortSpanishDateFromIso,
  hasRequiredPrivacyConsents,
  isRealUploadedMemberPhoto,
  isSafeImageUrl,
  parsePrivacyConsents,
  sanitizeAvatarUrl,
} from './privacyCompliance';
import type { MemberProfile } from '../types/gym';

test('isSafeImageUrl accepts relative assets, HTTPS URLs, and safe raster data URIs', () => {
  assert.equal(isSafeImageUrl('/toro-avatar.png'), true);
  assert.equal(isSafeImageUrl('https://lh3.googleusercontent.com/a/photo-123'), true);
  assert.equal(isSafeImageUrl('data:image/jpeg;base64,/9j/4AAQSkZJRg=='), true);
  assert.equal(isSafeImageUrl('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isSafeImageUrl('data:image/webp;base64,UklGRh4AAABXRUJQ'), true);
});

test('isSafeImageUrl blocks javascript:, SVG/HTML data URIs, HTTP, and protocol-relative URLs', () => {
  assert.equal(isSafeImageUrl('javascript:alert(1)'), false);
  assert.equal(isSafeImageUrl('data:text/html;base64,PHNjcmlwdD5hbGVydCgxKTwvc2NyaXB0Pg=='), false);
  assert.equal(isSafeImageUrl('data:image/svg+xml;base64,PHN2Zy8+'), false);
  assert.equal(isSafeImageUrl('http://insecure.example.com/avatar.jpg'), false);
  assert.equal(isSafeImageUrl('//evil.example.com/photo.jpg'), false);
  assert.equal(isSafeImageUrl('/assets/<script>.png'), false);
  assert.equal(isSafeImageUrl(''), false);
});

test('sanitizeAvatarUrl replaces unsafe avatar URLs with safe fallback', () => {
  const safe = sanitizeAvatarUrl('javascript:alert(1)', '/toro-fallback.png');
  assert.equal(safe, '/toro-fallback.png');
  assert.equal(
    sanitizeAvatarUrl('https://example.com/member.jpg', '/toro-fallback.png'),
    'https://example.com/member.jpg'
  );
});

test('isRealUploadedMemberPhoto distinguishes uploaded photos from default Toro avatar', () => {
  assert.equal(isRealUploadedMemberPhoto('/assets/toro_avatar_gold.png'), false);
  assert.equal(isRealUploadedMemberPhoto('data:image/jpeg;base64,/9j/4AAQ=='), true);
  assert.equal(isRealUploadedMemberPhoto('https://cdn.example.com/photo.jpg'), true);
});

test('createPrivacyConsentsRecord, parsePrivacyConsents, and hasRequiredPrivacyConsents enforce mandatory RGPD checks', () => {
  const valid = createPrivacyConsentsRecord({
    privacyPolicyAccepted: true,
    ageConfirmed14Plus: true,
    internalPhotoConsent: true,
    socialMediaImageConsent: false,
    marketingConsent: false,
    source: 'app-socio',
    now: new Date('2026-04-01T10:00:00.000Z'),
  });

  assert.equal(valid.policyVersion, CURRENT_PRIVACY_POLICY_VERSION);
  assert.equal(valid.acceptedAtIso, '2026-04-01T10:00:00.000Z');
  assert.equal(hasRequiredPrivacyConsents(valid), true);

  const parsed = parsePrivacyConsents(valid);
  assert.deepEqual(parsed, valid);

  const missingAge = createPrivacyConsentsRecord({
    privacyPolicyAccepted: true,
    ageConfirmed14Plus: false,
    internalPhotoConsent: false,
    socialMediaImageConsent: false,
    marketingConsent: false,
  });
  assert.equal(hasRequiredPrivacyConsents(missingAge), false);
  assert.equal(parsePrivacyConsents({ invalid: true }), undefined);
});

test('computeArcoDeadlineIso adds 30 statutory calendar days per Art. 12.3 RGPD', () => {
  const deadline = computeArcoDeadlineIso(new Date(2026, 3, 1)); // 2026-04-01
  assert.equal(deadline, '2026-05-01');
  assert.equal(formatShortSpanishDateFromIso(deadline), '01/05/2026');
});

test('escapeHtmlText and buildPrintableRgpdConsentSheetHtml escape untrusted user input', () => {
  assert.equal(escapeHtmlText('<script>alert("xss")</script>'), '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;');

  const html = buildPrintableRgpdConsentSheetHtml({
    memberName: 'Ana <script>alert(1)</script>',
    memberCode: 'FD-0007',
    memberEmail: 'ana@example.com',
    memberPhone: '600123456',
    issuerCif: 'B12345678',
    internalPhotoConsent: true,
    socialMediaImageConsent: false,
    marketingConsent: false,
    dateIso: '2026-04-01',
  });

  assert.equal(html.includes('<script>alert(1)</script>'), false);
  assert.equal(html.includes('Ana &lt;script&gt;alert(1)&lt;/script&gt;'), true);
  assert.equal(html.includes('NO GRABAR'), true);
  assert.equal(html.includes('B12345678'), true);
});

test('buildMemberDataPortabilityExport includes full RGPD identity, consents, workouts, payments, and fiscal notice', () => {
  const consents = createPrivacyConsentsRecord({
    privacyPolicyAccepted: true,
    ageConfirmed14Plus: true,
    internalPhotoConsent: false,
    socialMediaImageConsent: false,
    marketingConsent: false,
  });

  const member: MemberProfile = {
    isRegistered: true,
    name: 'Carlos Ruiz',
    alias: 'TORO CARLOS',
    founderNumber: 'FD-0012',
    memberNumber: 12,
    email: 'carlos@example.com',
    phone: '611222333',
    avatarUrl: 'data:image/jpeg;base64,/9j/4AAQ==',
    tier: 'Normal',
    goal: 'Fuerza',
    billingDay: 1,
    streakDays: 5,
    standardFee: 45,
    founderDiscountCafePct: 0,
    founderDiscountMerchPct: 0,
    weeklyGoalSessions: 4,
    weeklyCompletedSessions: 3,
    monthlyGoalSessions: 16,
    monthlyCompletedSessions: 12,
    annualGoalSessions: 180,
    annualCompletedSessions: 45,
    checkedInToday: false,
    lastCheckInTime: null,
    weeklyDaysDone: [true, false, true, false, true, false, false],
    activityPacks: [],
    loyaltyPoints: 250,
    pointsHistory: [],
    redeemedVouchers: [],
    feeStatus: 'al-dia',
    monthlyFee: 45,
    paidUntilDateIso: '2026-05-01',
    privacyConsents: consents,
  };

  const exported = buildMemberDataPortabilityExport({
    member,
    completedWorkouts: [],
    classes: [],
    transactions: [],
    invoices: [],
  });

  assert.equal(exported.memberIdentity.name, 'Carlos Ruiz');
  assert.equal(exported.memberIdentity.hasRealProfilePhoto, true);
  assert.equal(exported.privacyConsents?.policyVersion, CURRENT_PRIVACY_POLICY_VERSION);
  assert.match(exported.legalRetentionNotice, /4 y 6 años/);
  assert.match(exported.controller.supervisoryAuthority, /aepd\.es/);
});
