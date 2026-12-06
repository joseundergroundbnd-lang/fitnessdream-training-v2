export interface MobileBrowserAuthContext {
  isMobile: boolean;
  isAndroid: boolean;
  isIos: boolean;
  isInAppBrowser: boolean;
  inAppName: string | null;
}

const IN_APP_PATTERNS: Array<{ regex: RegExp; label: string }> = [
  { regex: /WhatsApp/i, label: 'WhatsApp' },
  { regex: /Instagram/i, label: 'Instagram' },
  { regex: /FBAN|FBAV|FB_IAB|FBIOS|Messenger/i, label: 'Facebook / Messenger' },
  { regex: /BytedanceWebview|musical_ly|TikTok/i, label: 'TikTok' },
  { regex: /Telegram/i, label: 'Telegram' },
  { regex: /LinkedInApp/i, label: 'LinkedIn' },
  { regex: /Line\//i, label: 'LINE' },
  { regex: /Snapchat/i, label: 'Snapchat' },
  { regex: /MicroMessenger/i, label: 'WeChat' },
  { regex: /GSA\//i, label: 'App de Google' },
  { regex: /; wv\)/i, label: 'navegador integrado' },
];

/**
 * Detects whether the user opened the app inside an embedded in-app browser (WhatsApp,
 * Instagram, Facebook, Android WebView, etc.) where Google OAuth popups and cross-domain
 * redirects are blocked or lose sessionStorage.
 */
export function detectMobileBrowserAuthContext(
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): MobileBrowserAuthContext {
  const ua = userAgent || '';
  const isAndroid = /Android/i.test(ua);
  const isIos = /iPhone|iPad|iPod/i.test(ua);
  const isMobile = isAndroid || isIos || /Mobile/i.test(ua);

  let inAppName: string | null = null;
  for (const entry of IN_APP_PATTERNS) {
    if (entry.regex.test(ua)) {
      inAppName = entry.label;
      break;
    }
  }

  // Generic iOS embedded WebView (WKWebView) lacks "Safari/" in its UA string
  if (!inAppName && isIos && /AppleWebKit/i.test(ua) && !/Safari\//i.test(ua) && !/CriOS|FxiOS|EdgiOS/i.test(ua)) {
    inAppName = 'navegador integrado';
  }

  return {
    isMobile,
    isAndroid,
    isIos,
    isInAppBrowser: Boolean(inAppName),
    inAppName,
  };
}

/**
 * Builds an Android Chrome Intent URL that breaks out of WhatsApp / QR scanner / Custom Tabs
 * and opens the exact current HTTPS page in real Google Chrome.
 */
export function buildAndroidChromeIntentUrl(currentUrl: string): string | null {
  try {
    const parsed = new URL(currentUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return null;
    const scheme = parsed.protocol.replace(':', '');
    const hostAndPath = `${parsed.host}${parsed.pathname}${parsed.search}${parsed.hash}`;
    return `intent://${hostAndPath}#Intent;scheme=${scheme};package=com.android.chrome;end`;
  } catch {
    return null;
  }
}

export interface FriendlyGoogleAuthError {
  tone: 'info' | 'error';
  message: string;
  needsExternalBrowserHelp: boolean;
}

/**
 * Maps Firebase Auth popup errors into clear, actionable Spanish messages for gym members,
 * avoiding technical errors or broken cross-domain redirect loops.
 */
export function formatFriendlyGoogleAuthError(
  code: string,
  userAgent: string = typeof navigator !== 'undefined' ? navigator.userAgent : '',
  hostname: string = typeof window !== 'undefined' ? window.location.hostname : 'tu dominio'
): FriendlyGoogleAuthError {
  const ctx = detectMobileBrowserAuthContext(userAgent);

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      tone: 'info',
      message: 'Has cerrado la ventana de Google antes de terminar el inicio de sesión.',
      needsExternalBrowserHelp: false,
    };
  }

  if (code === 'auth/unauthorized-domain') {
    return {
      tone: 'error',
      message: `El dominio «${hostname}» aún no está autorizado en Firebase Authentication. Añádelo en Firebase Console → Authentication → Settings → Dominios autorizados.`,
      needsExternalBrowserHelp: false,
    };
  }

  if (
    code === 'auth/popup-blocked' ||
    code === 'auth/operation-not-supported-in-this-environment' ||
    code === 'auth/missing-initial-state' ||
    code === 'auth/web-storage-unsupported'
  ) {
    if (ctx.isAndroid) {
      return {
        tone: 'error',
        message:
          'Este navegador del móvil bloqueó la ventana de acceso de Google (suele ocurrir al abrir el enlace desde WhatsApp, correo o la cámara QR). Pulsa «Abrir en Chrome» abajo o toca los 3 puntos (⋮) arriba a la derecha → «Abrir en Chrome».',
        needsExternalBrowserHelp: true,
      };
    }
    if (ctx.isIos) {
      return {
        tone: 'error',
        message:
          'Este navegador del iPhone bloqueó la ventana de acceso de Google. Pulsa el icono de compartir/brújula → «Abrir en Safari» (o copia el enlace y pégalo en Safari) y vuelve a pulsar «Entrar con Google».',
        needsExternalBrowserHelp: true,
      };
    }
    return {
      tone: 'error',
      message:
        'Tu navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes (pop-ups) para esta página o ábrela directamente en Chrome / Safari y vuelve a intentarlo.',
      needsExternalBrowserHelp: true,
    };
  }

  return {
    tone: 'error',
    message: `No se pudo iniciar sesión con Google (${code || 'error de red'}). Abre la app directamente en Chrome o Safari (no dentro de WhatsApp) e inténtalo de nuevo.`,
    needsExternalBrowserHelp: ctx.isMobile,
  };
}
