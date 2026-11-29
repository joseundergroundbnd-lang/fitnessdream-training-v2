import type { StandaloneAppId } from './appIdentity';

export type TutorialAppKey = 'socio' | 'coach' | 'direccion';

export interface TutorialChapter {
  stepNumber: string;
  title: string;
  summary: string;
}

export interface AppTutorialAsset {
  key: TutorialAppKey;
  appLabel: string;
  title: string;
  subtitle: string;
  exampleBadge: string;
  accentColor: 'cyan' | 'gold';
  voiceName: 'Enceladus';
  videoUrl: string;
  videoFilename: string;
  videoPosterUrl: string;
  pdfUrl: string;
  pdfFilename: string;
  pdfPageCount: number;
  pdfPreviewUrls: [string, string, string];
  chapters: TutorialChapter[];
}

export const APP_TUTORIALS: Record<TutorialAppKey, AppTutorialAsset> = {
  socio: {
    key: 'socio',
    appLabel: 'App Socio · FitnessDreams',
    title: 'Guía Completa App Socio (Paso a Paso)',
    subtitle:
      'Ejemplo real desde cero con @ToroAlex (FD-042): Pase QR, Aro de Constancia, Mi Perfil, Bonos Toro, Entreno Telju, Coach de Turno, Clases, Mapa 3D y Club.',
    exampleBadge: 'Ejemplo real: Alex Navarro (@ToroAlex · FD-042)',
    accentColor: 'cyan',
    voiceName: 'Enceladus',
    videoUrl: '/dossier/Video-Guia-Completa-App-Socio.webm',
    videoFilename: 'Video-Guia-Completa-App-Socio-Enceladus.webm',
    videoPosterUrl: '/dossier/socio-guide-video-poster.png',
    pdfUrl: '/dossier/Guia-Completa-App-Socio.pdf',
    pdfFilename: 'Guia-Completa-App-Socio-FitnessDreams.pdf',
    pdfPageCount: 6,
    pdfPreviewUrls: [
      '/dossier/socio-pdf-preview-p1.png',
      '/dossier/socio-pdf-preview-p3.png',
      '/dossier/socio-pdf-preview-p5.png',
    ],
    chapters: [
      {
        stepNumber: 'PASO 1',
        title: 'Inicio, Pase QR y Aros de Constancia',
        summary: 'Acceso al torno con QR que suma al instante a tu Aro Semanal, Mensual y Anual.',
      },
      {
        stepNumber: 'PASO 2',
        title: 'Mi Perfil, Alias, Bonos Toro y Puntos QR',
        summary:
          'Nº de Socio, alias público para rankings, membresía, fichas visuales de Bonos Toro y puntos por compras.',
      },
      {
        stepNumber: 'PASO 3',
        title: 'Entreno Libre + Pedir Rutina al Coach de Turno',
        summary:
          'Catálogo Telju, mancuernas y polea, coach disponible en sala, chat con voz y Chat de Recepción.',
      },
      {
        stepNumber: 'PASO 4',
        title: 'Clases Dirigidas y Mapa 3D de Benidorm',
        summary: 'Reservas en Toro Jiu-Jitsu, Boxeo y Jumping + mapa interactivo de 8 zonas y Fit Café.',
      },
      {
        stepNumber: 'PASO 5',
        title: 'Club, Gym Bro, Tablón Digital y Buzón Privado',
        summary:
          'Desafío Mancuerna 70 kg, duelos Gym Bro QR, eventos/clases/DJ y tus sugerencias privadas.',
      },
    ],
  },
  coach: {
    key: 'coach',
    appLabel: 'App Coach (Javi Busta y Joel)',
    title: 'Guía Completa App Coach (Paso a Paso)',
    subtitle:
      'Ejemplo real desde cero con Coach Javi Busta preparando una rutina para Alex Navarro (FD-042): Ficha 360°, Pirámides, Chat/Audios, Demanda de Clases y Tablón.',
    exampleBadge: 'Ejemplo real: Coach Javi Busta → Alex Navarro (FD-042)',
    accentColor: 'cyan',
    voiceName: 'Enceladus',
    videoUrl: '/dossier/Video-Guia-Completa-App-Coach.webm',
    videoFilename: 'Video-Guia-Completa-App-Coach-Enceladus.webm',
    videoPosterUrl: '/dossier/coach-guide-video-poster.png',
    pdfUrl: '/dossier/Guia-Completa-App-Coach.pdf',
    pdfFilename: 'Guia-Completa-App-Coach-FitnessDreams.pdf',
    pdfPageCount: 6,
    pdfPreviewUrls: [
      '/dossier/coach-guide-pdf-preview-p1.png',
      '/dossier/coach-guide-pdf-preview-p3.png',
      '/dossier/coach-guide-pdf-preview-p5.png',
    ],
    chapters: [
      {
        stepNumber: 'PASO 1',
        title: 'App Propia, Icono con Foto y «Mi App Socio»',
        summary: 'Acceso directo para Javi y Joel, conexión Google del club y enlace a su propia app de socio.',
      },
      {
        stepNumber: 'PASO 2',
        title: 'Ficha 360° del Socio (Sin Repetir Músculos)',
        summary:
          'Cuota al día, días asistidos al mes, grupos ya entrenados vs descansados hoy, bonos y reservas.',
      },
      {
        stepNumber: 'PASO 3',
        title: 'Constructor de Rutinas, Pirámides y Cardio',
        summary:
          'Plan Diario/Semanal/Mensual/Trimestral con Telju, Mancuernas, Polea, 1–10 series, pirámide y cardio.',
      },
      {
        stepNumber: 'PASO 4',
        title: 'Chat con Audios + Reservas y Demanda Semanal',
        summary:
          'Mensajes y notas de voz con ficha visible + gráfica semanal de clases más demandadas e inscritos.',
      },
      {
        stepNumber: 'PASO 5',
        title: 'Tablón Digital y Buzón de Sugerencias',
        summary: 'Publicar carteles, eventos, horarios o vídeos y responder sugerencias junto a Dirección.',
      },
    ],
  },
  direccion: {
    key: 'direccion',
    appLabel: 'App Dirección y Recepción',
    title: 'Guía Completa App Dirección (Paso a Paso)',
    subtitle:
      'Ejemplo real desde cero dando de alta a Lucía Vidal (@LuciaFit · FD-0079): Coach de Turno, Altas/Bonos, Directorio 360°, Fichaje Legal, Lector QR Dual y Estadísticas <20%.',
    exampleBadge: 'Ejemplo real: Alta Lucía Vidal (@LuciaFit · FD-0079)',
    accentColor: 'gold',
    voiceName: 'Enceladus',
    videoUrl: '/dossier/Video-Guia-Completa-App-Direccion.webm',
    videoFilename: 'Video-Guia-Completa-App-Direccion-Enceladus.webm',
    videoPosterUrl: '/dossier/direccion-guide-video-poster.png',
    pdfUrl: '/dossier/Guia-Completa-App-Direccion.pdf',
    pdfFilename: 'Guia-Completa-App-Direccion-FitnessDreams.pdf',
    pdfPageCount: 6,
    pdfPreviewUrls: [
      '/dossier/direccion-pdf-preview-p1.png',
      '/dossier/direccion-pdf-preview-p3.png',
      '/dossier/direccion-pdf-preview-p5.png',
    ],
    chapters: [
      {
        stepNumber: 'PASO 1',
        title: 'Recepción, Coach de Turno y Panel de Avisos',
        summary:
          'Icono dorado en PC/Mac/móvil, coach en sala sincronizado y alertas de impagos, riesgo y clases <20%.',
      },
      {
        stepNumber: 'PASO 2',
        title: 'Alta de Socio Numerado, Membresías y Bonos Toro',
        summary:
          'Alta real de Lucía Vidal (FD-0079) con plan Normal/Premium/Solo Bonos y Bonos Toro.',
      },
      {
        stepNumber: 'PASO 3',
        title: 'Directorio de Usuarios 360° y Chat de Recepción',
        summary:
          'Buscador por nombre/alias/nº socio, cobro, asistencia mensual, bonos y chat administrativo.',
      },
      {
        stepNumber: 'PASO 4',
        title: 'Fichaje Legal de Empleados y Lector QR Dual',
        summary:
          'QR personal FD:STAFF, descarga CSV mensual y Lector Dual (Modo Acceso/Fichaje y Modo Puntos).',
      },
      {
        stepNumber: 'PASO 5',
        title: 'Tablón, Buzón, Estadísticas (<20%) y Retos',
        summary:
          'Publicación de carteles/vídeos, alertas de baja demanda (<20%), retención y premios del club.',
      },
    ],
  },
};

export function resolveTutorialAppKey(appId: StandaloneAppId | 'socio' | 'coach' | 'direccion'): TutorialAppKey {
  if (appId === 'coach-javi' || appId === 'coach-joel' || appId === 'coach') {
    return 'coach';
  }
  if (appId === 'direccion') {
    return 'direccion';
  }
  return 'socio';
}

export function getAppTutorialAsset(appId: StandaloneAppId | 'socio' | 'coach' | 'direccion'): AppTutorialAsset {
  return APP_TUTORIALS[resolveTutorialAppKey(appId)];
}
