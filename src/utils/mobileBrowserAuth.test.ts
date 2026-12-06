import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAndroidChromeIntentUrl,
  detectMobileBrowserAuthContext,
  formatFriendlyGoogleAuthError,
} from './mobileBrowserAuth';

test('detectMobileBrowserAuthContext detects WhatsApp, Instagram, Android WebView, and iOS WKWebView while allowing normal Chrome/Safari', () => {
  const whatsappAndroid = detectMobileBrowserAuthContext(
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/126.0.0.0 Mobile Safari/537.36 WhatsApp/2.24.12'
  );
  assert.equal(whatsappAndroid.isAndroid, true);
  assert.equal(whatsappAndroid.isInAppBrowser, true);
  assert.equal(whatsappAndroid.inAppName, 'WhatsApp');

  const androidWv = detectMobileBrowserAuthContext(
    'Mozilla/5.0 (Linux; Android 13; SM-A546B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0.0.0 Mobile Safari/537.36'
  );
  assert.equal(androidWv.isInAppBrowser, true);

  const normalAndroidChrome = detectMobileBrowserAuthContext(
    'Mozilla/5.0 (Linux; Android 14; SM-S918B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36'
  );
  assert.equal(normalAndroidChrome.isAndroid, true);
  assert.equal(normalAndroidChrome.isInAppBrowser, false);

  const iosWebView = detectMobileBrowserAuthContext(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148'
  );
  assert.equal(iosWebView.isIos, true);
  assert.equal(iosWebView.isInAppBrowser, true);

  const normalIosSafari = detectMobileBrowserAuthContext(
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1'
  );
  assert.equal(normalIosSafari.isIos, true);
  assert.equal(normalIosSafari.isInAppBrowser, false);
});

test('buildAndroidChromeIntentUrl constructs valid Android Chrome breakout intent URL', () => {
  assert.equal(
    buildAndroidChromeIntentUrl('https://fitnessdream-training.vercel.app/?mode=socio'),
    'intent://fitnessdream-training.vercel.app/?mode=socio#Intent;scheme=https;package=com.android.chrome;end'
  );
  assert.equal(buildAndroidChromeIntentUrl('javascript:alert(1)'), null);
});

test('formatFriendlyGoogleAuthError explains popup-blocked clearly on Android/iOS without recommending broken redirects', () => {
  const androidPopupBlocked = formatFriendlyGoogleAuthError(
    'auth/popup-blocked',
    'Mozilla/5.0 (Linux; Android 14; SM-A546B) AppleWebKit/537.36 Chrome/126.0.0.0 Mobile Safari/537.36'
  );
  assert.equal(androidPopupBlocked.tone, 'error');
  assert.equal(androidPopupBlocked.needsExternalBrowserHelp, true);
  assert.match(androidPopupBlocked.message, /Abrir en Chrome/i);

  const iosPopupBlocked = formatFriendlyGoogleAuthError(
    'auth/operation-not-supported-in-this-environment',
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148'
  );
  assert.equal(iosPopupBlocked.needsExternalBrowserHelp, true);
  assert.match(iosPopupBlocked.message, /Safari/i);

  const closedByUser = formatFriendlyGoogleAuthError('auth/popup-closed-by-user');
  assert.equal(closedByUser.tone, 'info');
  assert.equal(closedByUser.needsExternalBrowserHelp, false);
});
