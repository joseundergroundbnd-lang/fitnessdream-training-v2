import type { StandaloneAppId } from './appIdentity';

export type TutorialAppKey = 'socio' | 'coach' | 'direccion' | 'gestion' | 'lector-qr';

export interface TutorialChapter {
  stepNumber: string;
  title: string;
  summary: string;
  startSeconds?: number;
  narrationScript?: string;
}

export interface AppTutorialAsset {
  key: TutorialAppKey;
  appLabel: string;
  title: string;
  subtitle: string;
  exampleBadge: string;
  accentColor: 'cyan' | 'gold';
  voiceName: 'Enceladus';
  videoAspect?: '9:16' | '16:9';
  hasPdf?: boolean;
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
  gestion: {
    key: 'gestion',
    appLabel: 'Gestión · TPV, Gráficas y Cierre Z',
    title: 'Vídeo Guía Completa de Gestión (Paso a Paso)',
    subtitle:
      'Recorrido práctico punto por punto: conexión en la nube, Apertura de Caja (100 €), TPV con cobro bloqueado, ticket automático y Factura oficial, Calculadora Familia/Grupos con reparto por socio, las 4 gráficas, Cierre Z con arqueo + Gmail + Historial y la tabla de gestiones del día.',
    exampleBadge: 'Locución profesional · Español de España (Voz Enceladus)',
    accentColor: 'gold',
    voiceName: 'Enceladus',
    videoAspect: '16:9',
    hasPdf: false,
    videoUrl: '/dossier/Video-Guia-Completa-Gestion.webm',
    videoFilename: 'Video-Guia-Completa-Gestion-Enceladus.webm',
    videoPosterUrl: '/dossier/gestion-guide-video-poster.png',
    pdfUrl: '',
    pdfFilename: '',
    pdfPageCount: 0,
    pdfPreviewUrls: ['', '', ''],
    chapters: [
      {
        stepNumber: 'PASO 1',
        title: 'Comprobar Conexión a la Nube y Sincronización',
        summary:
          'Verificar la sesión de Google autorizada en verde y el botón «Sincronizar ahora» para que varios ordenadores trabajen al unísono.',
      },
      {
        stepNumber: 'PASO 2',
        title: 'Apertura de Caja Mañanera y Cambio Inicial (100 €)',
        summary:
          'Pulsar «Apertura de Caja» al comenzar la jornada para poner el turno a 0,00 € y confirmar los 100,00 € de fondo de cambio.',
      },
      {
        stepNumber: 'PASO 3',
        title: 'Uso del TPV, Bloqueo «COBRADO», Ticket y Factura',
        summary:
          'Buscar por nº de socio o nombre, cobrar en Metálico o Tarjeta, bloqueo oscuro anti-duplicados con botón Borrar, ticket automático al socio y botón Factura (CIF editable, Email y Perfil).',
      },
      {
        stepNumber: 'PASO 4',
        title: 'Calculadora Familia / Grupos (-10%) y Reparto Individual',
        summary:
          'Calcular el descuento familiar, pulsar «Cargar en el TPV» y asignar cada socio beneficiado para dividir el importe y activar el acceso de todos por separado.',
      },
      {
        stepNumber: 'PASO 5',
        title: 'Lectura de las 4 Gráficas de Contabilidad',
        summary:
          'Gráfica de Metálico (verde), Tarjeta (azul), Combinada Total Caja Z apilada de 7/14 días y Desglose por Concepto.',
      },
      {
        stepNumber: 'PASO 6',
        title: 'Cierre Z con Calculadora de Arqueo, Gmail e Historial',
        summary:
          'Contar billetes y monedas dejando los 100 € fijos de cambio, verificar el efectivo exacto a retirar, enviar el Excel por Gmail a los correos y guardar la Z en el Historial.',
      },
      {
        stepNumber: 'PASO 7',
        title: 'Tabla de Gestiones y Cobros del Día',
        summary:
          'Revisar hora, número de ticket, socio, concepto y método de cada cobro, emitir facturas desde cualquier fila o anular un error al instante.',
      },
    ],
  },
  'lector-qr': {
    key: 'lector-qr',
    appLabel: 'Lector QR Físico · Tera HW0001',
    title: 'Instalación y Manejo del Lector QR Tera HW0001 con la App de Gestión',
    subtitle:
      'Guía completa paso a paso para tu nuevo lector Tera HW0001 (USB, inalámbrico 2.4 GHz y Bluetooth con soporte manos libres): conexión Plug & Play, carga segura 5V/1A, sensor automático, corrección automática de teclado español, cobro rápido en TPV y control de acceso.',
    exampleBadge: 'Tera HW0001 (B09MQH5WTV) · Vídeo HD 16:9 + Locución Española',
    accentColor: 'cyan',
    voiceName: 'Enceladus',
    videoAspect: '16:9',
    hasPdf: false,
    videoUrl: '/dossier/Video-Instalacion-Lector-QR-Tera-HW0001.webm',
    videoFilename: 'Video-Instalacion-Lector-QR-Tera-HW0001.webm',
    videoPosterUrl: '/dossier/lector-qr-video-poster.png',
    pdfUrl: '',
    pdfFilename: '',
    pdfPageCount: 0,
    pdfPreviewUrls: ['', '', ''],
    chapters: [
      {
        stepNumber: 'PASO 1',
        startSeconds: 0,
        title: 'Qué incluye tu Lector Tera HW0001 (1D/2D QR)',
        summary:
          'Pistola 1D/2D compatible con pantallas de móvil, soporte ajustable manos libres, cable USB y mini receptor inalámbrico 2.4 GHz. Plug & Play sin drivers.',
        narrationScript:
          'Bienvenido a la guía de instalación de tu lector de códigos QR Tera HW0001 para FitnessDreams. En la caja encontrarás el lector dos D para pantallas de móvil, su soporte manos libres, el cable USB y el mini receptor inalámbrico dos punto cuatro gigahercios. No necesitas instalar ningún programa ni driver.',
      },
      {
        stepNumber: 'PASO 2',
        startSeconds: 9.4,
        title: 'Conexión al PC (USB, 2.4 GHz o Bluetooth) y Carga 5V/1A',
        summary:
          'Enchufa el receptor 2.4 GHz o el cable USB al PC de recepción (o vincula por Bluetooth en tablet/móvil). Carga siempre a 5V/1A en el puerto USB del ordenador; evita cargadores rápidos.',
        narrationScript:
          'Paso uno: conecta el lector al ordenador de recepción. La opción más rápida y estable es enchufar el mini receptor USB dos punto cuatro gigahercios o el cable USB directo. Para tablets o móviles, escanea el código de Bluetooth del manual. Recuerda cargarlo siempre en un puerto USB de cinco voltios y un amperio, nunca con cargadores rápidos de teléfono.',
      },
      {
        stepNumber: 'PASO 3',
        startSeconds: 20.8,
        title: 'Modo Manos Libres + Teclado Español Automático',
        summary:
          'Coloca el lector en su soporte y escanea «Auto-Sensing / Detección Automática» del manual. FitnessDreams corrige automáticamente la Ñ, comillas y signos aunque el lector venga en teclado inglés.',
        narrationScript:
          'Paso dos: coloca el lector en su soporte mirando hacia el mostrador y escanea en el manual impreso el código de detección automática o auto sensing, para que lea el móvil del socio sin apretar el gatillo. Y tranquilo con el teclado español: la app corrige automáticamente la eñe, las comillas y los signos aunque el lector venga de fábrica en inglés.',
      },
      {
        stepNumber: 'PASO 4',
        startSeconds: 32.2,
        title: 'Abrir Dirección → MEMBRESÍAS y TPV («Pistola ON»)',
        summary:
          'Inicia sesión con el correo del club y comprueba la barra azul «Lector QR Físico Tera HW0001 · Activo en segundo plano». No hace falta hacer clic en ninguna casilla.',
        narrationScript:
          'Paso tres: abre la aplicación de Dirección y entra en la pestaña Membresías y TPV con el correo autorizado del gimnasio. Verás la barra azul confirmando que el lector Tera está activo en segundo plano. No tienes que hacer clic en ningún recuadro antes de escanear.',
      },
      {
        stepNumber: 'PASO 5',
        startSeconds: 42.6,
        title: 'Uso Diario en TPV (Modo «Cargar en TPV»)',
        summary:
          'El socio acerca su QR al soporte: su ficha se abre sola mostrando estado verde o rojo, taquilla y bonos Toro. Marca cuota, taquilla o bono y cobra en Metálico o Tarjeta.',
        narrationScript:
          'Paso cuatro: con el modo Cargar en TPV activado, el socio acerca su pase QR al soporte, suena el pitido y su ficha se carga sola en pantalla. Al instante ves si está en verde o pendiente, sus bonos y su taquilla, listo para cobrar en metálico o tarjeta y activar su QR verde en tiempo real.',
      },
      {
        stepNumber: 'PASO 6',
        startSeconds: 54,
        title: 'Control de Acceso, Fichajes y Puntos Fit Café',
        summary:
          'Cambia a «Control de Acceso» para validar entradas sin salir del TPV (con botón «Cargar en TPV» si está vencido), o abre «Lector QR Dual» para empleados y puntos de tienda.',
        narrationScript:
          'Paso cinco: si cambias el selector a Control de Acceso, cada socio que pasa el móvil valida su entrada sin salir del TPV, sonando doble pitido verde si está al día o alarma roja con botón directo para cobrar si tiene cuota pendiente. Y en la pantalla Lector QR Dual puedes fichar empleados y sumar puntos en Fit Café.',
      },
      {
        stepNumber: 'PASO 7',
        startSeconds: 65.4,
        title: 'Prueba Final en 10 Segundos',
        summary:
          'Enchufa el lector, abre MEMBRESÍAS y TPV, acerca un QR de prueba y confirma el pitido y el aviso en pantalla. Si un socio es recién dado de alta, pulsa «Sincronizar ahora».',
        narrationScript:
          'Paso seis: haz una prueba rápida en diez segundos. Enchufa el receptor USB, abre Membresías y TPV y acerca el QR de un socio al soporte. Comprobarás el pitido y su ficha en pantalla al instante. Tu recepción ya está completamente preparada para trabajar hoy mismo con el lector Tera HW0001.',
      },
    ],
  },
};

export function resolveTutorialAppKey(
  appId: StandaloneAppId | 'socio' | 'coach' | 'direccion' | 'gestion' | 'lector-qr'
): TutorialAppKey {
  if (appId === 'lector-qr') {
    return 'lector-qr';
  }
  if (appId === 'gestion') {
    return 'gestion';
  }
  if (appId === 'coach-javi' || appId === 'coach-joel' || appId === 'coach') {
    return 'coach';
  }
  if (appId === 'direccion') {
    return 'direccion';
  }
  return 'socio';
}

export function getAppTutorialAsset(
  appId: StandaloneAppId | 'socio' | 'coach' | 'direccion' | 'gestion' | 'lector-qr'
): AppTutorialAsset {
  return APP_TUTORIALS[resolveTutorialAppKey(appId)];
}
