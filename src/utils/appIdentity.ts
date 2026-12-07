import type { AppWorkspaceMode } from '../types/gym';
import { DIRECT_SHARED_APP_URL, resolveDirectPublicUrl } from './pwaUtils';

export type StandaloneAppId =
  | 'socio'
  | 'coach-javi'
  | 'coach-joel'
  | 'coach-miguel'
  | 'coach-jiujitsu'
  | 'coach-boxeo'
  | 'direccion'
  | 'lector';

export interface StandaloneAppConfig {
  appId: StandaloneAppId;
  workspaceMode: AppWorkspaceMode;
  lockedCoachId:
    | 'coach-javi'
    | 'coach-joel'
    | 'coach-miguel'
    | 'coach-jiujitsu'
    | 'coach-boxeo'
    | null;
  displayName: string;
  shortName: string;
  documentTitle: string;
  manifestHref: string;
  appleTouchIconHref: string;
  icon192Href: string;
  icon512Href: string;
  installSubtitle: string;
  installIconLabel: string;
  accentColor: 'blue' | 'amber' | 'gold' | 'emerald';
  queryString: string;
  /** Strictly false for App Socio so members never see staff tools, even if an admin tests `/`. */
  isStaffApp: boolean;
  /** Only Recepción / Dirección exposes the Turnstile QR Scanner & Opening Kit (Cartel A3, Guías PDF, Vídeos). */
  allowReceptionKit: boolean;
}

const APP_CONFIGS: Record<StandaloneAppId, StandaloneAppConfig> = {
  socio: {
    appId: 'socio',
    workspaceMode: 'socio',
    lockedCoachId: null,
    displayName: 'FitnessDreams Training',
    shortName: 'Training',
    documentTitle: 'FitnessDreams — Work Your Dreams',
    manifestHref: '/manifest.webmanifest',
    appleTouchIconHref: '/icon-pedestal-180.png',
    icon192Href: '/icon-pedestal-192.png',
    icon512Href: '/icon-pedestal-512.png',
    installSubtitle: 'App Oficial de Socios · Acceso Directo',
    installIconLabel: 'el icono del pedestal «Training»',
    accentColor: 'blue',
    queryString: '',
    isStaffApp: false,
    allowReceptionKit: false,
  },
  'coach-javi': {
    appId: 'coach-javi',
    workspaceMode: 'coach',
    lockedCoachId: 'coach-javi',
    displayName: 'Coach Javi · FitnessDreams',
    shortName: 'Coach Javi',
    documentTitle: 'Coach Javi · FitnessDreams',
    manifestHref: '/manifest-coach-javi.webmanifest',
    appleTouchIconHref: '/icon-coach-javi-180.png',
    icon192Href: '/icon-coach-javi-192.png',
    icon512Href: '/icon-coach-javi-512.png',
    installSubtitle: 'App Exclusiva Coach Javi Busta',
    installIconLabel: 'tu foto de Coach Javi',
    accentColor: 'amber',
    queryString: '?mode=coach-javi',
    isStaffApp: true,
    allowReceptionKit: false,
  },
  'coach-joel': {
    appId: 'coach-joel',
    workspaceMode: 'coach',
    lockedCoachId: 'coach-joel',
    displayName: 'Coach Joel · FitnessDreams',
    shortName: 'Coach Joel',
    documentTitle: 'Coach Joel · FitnessDreams',
    manifestHref: '/manifest-coach-joel.webmanifest',
    appleTouchIconHref: '/icon-coach-joel-180.png',
    icon192Href: '/icon-coach-joel-192.png',
    icon512Href: '/icon-coach-joel-512.png',
    installSubtitle: 'App Exclusiva Coach Joel',
    installIconLabel: 'tu foto de Coach Joel',
    accentColor: 'amber',
    queryString: '?mode=coach-joel',
    isStaffApp: true,
    allowReceptionKit: false,
  },
  'coach-miguel': {
    appId: 'coach-miguel',
    workspaceMode: 'coach',
    lockedCoachId: 'coach-miguel',
    displayName: 'Coach Miguel · FitnessDreams',
    shortName: 'Coach Miguel',
    documentTitle: 'Coach Miguel · FitnessDreams',
    manifestHref: '/manifest-coach-miguel.webmanifest',
    appleTouchIconHref: '/icon-coach-miguel-180.png',
    icon192Href: '/icon-coach-miguel-192.png',
    icon512Href: '/icon-coach-miguel-512.png',
    installSubtitle: 'App Exclusiva Coach Miguel',
    installIconLabel: 'tu foto de Coach Miguel',
    accentColor: 'amber',
    queryString: '?mode=coach-miguel',
    isStaffApp: true,
    allowReceptionKit: false,
  },
  'coach-jiujitsu': {
    appId: 'coach-jiujitsu',
    workspaceMode: 'coach-jiujitsu',
    lockedCoachId: 'coach-jiujitsu',
    displayName: 'Sensei Pepe · SIN EGO Jiu-Jitsu',
    shortName: 'Sensei Pepe',
    documentTitle: 'SIN EGO Jiu-Jitsu · Sensei Pepe · FitnessDreams',
    manifestHref: '/manifest-coach-jiujitsu.webmanifest',
    appleTouchIconHref: '/icon-coach-jiujitsu-180.png',
    icon192Href: '/icon-coach-jiujitsu-192.png',
    icon512Href: '/icon-coach-jiujitsu-512.png',
    installSubtitle: 'App Independiente · Sensei Pepe · SIN EGO BJJ',
    installIconLabel: 'la foto de Sensei Pepe con kimono blanco',
    accentColor: 'amber',
    queryString: '?mode=coach-jiujitsu',
    isStaffApp: true,
    allowReceptionKit: false,
  },
  'coach-boxeo': {
    appId: 'coach-boxeo',
    workspaceMode: 'coach-boxeo',
    lockedCoachId: 'coach-boxeo',
    displayName: 'Coach Boxeo · FitnessDreams',
    shortName: 'Coach Boxeo',
    documentTitle: 'Coach Boxeo · FitnessDreams Benidorm',
    manifestHref: '/manifest-coach-boxeo.webmanifest',
    appleTouchIconHref: '/icon-coach-boxeo-180.png',
    icon192Href: '/icon-coach-boxeo-192.png',
    icon512Href: '/icon-coach-boxeo-512.png',
    installSubtitle: 'App Independiente · Coach Boxeo FitnessDreams',
    installIconLabel: 'la foto de tu Coach de Boxeo',
    accentColor: 'amber',
    queryString: '?mode=coach-boxeo',
    isStaffApp: true,
    allowReceptionKit: false,
  },
  direccion: {
    appId: 'direccion',
    workspaceMode: 'direccion',
    lockedCoachId: null,
    displayName: 'Dirección · FitnessDreams',
    shortName: 'Dirección',
    documentTitle: 'Dirección · FitnessDreams',
    manifestHref: '/manifest-direccion.webmanifest',
    appleTouchIconHref: '/icon-direccion-180.png',
    icon192Href: '/icon-direccion-192.png',
    icon512Href: '/icon-direccion-512.png',
    installSubtitle: 'App Recepción y Dirección · Control del Club',
    installIconLabel: 'el icono de la pesa dorada «Dirección»',
    accentColor: 'gold',
    queryString: '?mode=direccion',
    isStaffApp: true,
    allowReceptionKit: true,
  },
  lector: {
    appId: 'lector',
    workspaceMode: 'lector',
    lockedCoachId: null,
    displayName: 'Lector QR · FitnessDreams',
    shortName: 'Lector QR',
    documentTitle: 'Lector QR Torno · FitnessDreams',
    manifestHref: '/manifest-direccion.webmanifest',
    appleTouchIconHref: '/icon-direccion-180.png',
    icon192Href: '/icon-direccion-192.png',
    icon512Href: '/icon-direccion-512.png',
    installSubtitle: 'Lector QR de Torno · Recepción',
    installIconLabel: 'el icono de la pesa dorada «Dirección»',
    accentColor: 'emerald',
    queryString: '?mode=lector',
    isStaffApp: true,
    allowReceptionKit: false,
  },
};

/**
 * Resolves which standalone app (Socio, Coaches, Jiu-Jitsu, Boxeo, Dirección, Lector QR) is active
 * purely from the URL query string.
 */
export function resolveStandaloneAppId(search: string, pathname?: string): StandaloneAppId {
  const params = new URLSearchParams(search || '');
  const mode = (params.get('mode') || '').trim().toLowerCase();
  const coach = (params.get('coach') || '').trim().toLowerCase();
  const rawPath =
    pathname !== undefined
      ? pathname
      : typeof window !== 'undefined'
        ? window.location.pathname
        : '';
  const cleanPath = rawPath.replace(/\/+$/, '').toLowerCase();

  if (
    mode === 'coach-jiujitsu' ||
    mode === 'jiujitsu' ||
    mode === 'pepe' ||
    cleanPath === '/jiujitsu' ||
    cleanPath === '/coach-jiujitsu'
  ) {
    return 'coach-jiujitsu';
  }
  if (
    mode === 'coach-boxeo' ||
    mode === 'boxeo' ||
    cleanPath === '/boxeo' ||
    cleanPath === '/coach-boxeo'
  ) {
    return 'coach-boxeo';
  }
  if (mode === 'coach-javi') return 'coach-javi';
  if (mode === 'coach-joel') return 'coach-joel';
  if (mode === 'coach-miguel' || mode === 'miguel' || cleanPath === '/coach-miguel') {
    return 'coach-miguel';
  }
  if (mode === 'coach') {
    if (coach === 'joel' || coach === 'coach-joel') return 'coach-joel';
    if (coach === 'miguel' || coach === 'coach-miguel') return 'coach-miguel';
    if (coach === 'pepe' || coach === 'jiujitsu' || coach === 'coach-jiujitsu') {
      return 'coach-jiujitsu';
    }
    if (coach === 'boxeo' || coach === 'diego' || coach === 'coach-boxeo') {
      return 'coach-boxeo';
    }
    return 'coach-javi';
  }
  if (mode === 'direccion') return 'direccion';
  if (mode === 'lector') return 'lector';
  return 'socio';
}

export function getStandaloneAppConfig(appId: StandaloneAppId): StandaloneAppConfig {
  return APP_CONFIGS[appId];
}

export function resolveStandaloneAppConfigFromSearch(search: string): StandaloneAppConfig {
  return APP_CONFIGS[resolveStandaloneAppId(search)];
}

/**
 * Builds the exact production install URL preserving the dedicated app mode parameter
 * (so installing from Coach Javi, Coach Joel or Dirección keeps its own mode URL).
 */
export function buildStandaloneInstallUrl(
  appId: StandaloneAppId,
  currentOrigin?: string
): string {
  const base = resolveDirectPublicUrl(currentOrigin) || DIRECT_SHARED_APP_URL;
  const qs = APP_CONFIGS[appId].queryString;
  return qs ? `${base}/${qs}` : base;
}

/**
 * Synchronizes document title, Web App Manifest, Apple Touch Icon, and favicon in the browser DOM
 * so iOS Safari ("Add to Home Screen") and Android Chrome install the exact app identity & icon.
 */
export function applyStandaloneAppHeadMetadata(config: StandaloneAppConfig): void {
  if (typeof document === 'undefined') return;

  document.title = config.documentTitle;

  const upsertMeta = (name: string, content: string) => {
    let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
    if (!el) {
      el = document.createElement('meta');
      el.name = name;
      document.head.appendChild(el);
    }
    el.content = content;
  };

  upsertMeta('apple-mobile-web-app-title', config.shortName);

  // Replace manifest link cleanly so Chromium/Safari re-reads the app-specific manifest
  const existingManifests = document.querySelectorAll('link[rel="manifest"]');
  existingManifests.forEach((node) => node.parentNode?.removeChild(node));
  const manifestLink = document.createElement('link');
  manifestLink.rel = 'manifest';
  manifestLink.href = config.manifestHref;
  document.head.appendChild(manifestLink);

  // Replace apple-touch-icon links so iOS Safari uses the exact PNG icon for this app
  const existingAppleIcons = document.querySelectorAll('link[rel="apple-touch-icon"]');
  existingAppleIcons.forEach((node) => node.parentNode?.removeChild(node));
  const appleLink = document.createElement('link');
  appleLink.rel = 'apple-touch-icon';
  appleLink.setAttribute('sizes', '180x180');
  appleLink.href = config.appleTouchIconHref;
  document.head.appendChild(appleLink);

  // Update PNG favicons
  const existingIcons = document.querySelectorAll('link[rel="icon"]');
  existingIcons.forEach((node) => node.parentNode?.removeChild(node));
  const icon192 = document.createElement('link');
  icon192.rel = 'icon';
  icon192.type = 'image/png';
  icon192.setAttribute('sizes', '192x192');
  icon192.href = config.icon192Href;
  document.head.appendChild(icon192);

  const icon512 = document.createElement('link');
  icon512.rel = 'icon';
  icon512.type = 'image/png';
  icon512.setAttribute('sizes', '512x512');
  icon512.href = config.icon512Href;
  document.head.appendChild(icon512);
}
