import type { GymZoneId } from '../types/gym';

export interface ZoneSignageSpec {
  zoneId: GymZoneId;
  badgeNumber: string;
  vinylTitle: string;
  vinylSubtitle: string;
  directionHint: string;
  schedule: string;
  accentHex: string;
  legendSide: 'left' | 'right';
  toroPersonaLabel: string;
  avatarFileName: string;
  keyHighlights: string[];
  memberRules: string[];
  mandatoryWarning?: string;
}

export interface ToroPromoChapterSpec {
  id: string;
  order: number;
  zoneId?: GymZoneId;
  label: string;
  badge: string;
  shotATitle: string;
  shotASubtitle: string;
  shotAQuote: string;
  shotBTitle: string;
  shotBSubtitle: string;
  shotBMachines: Array<{ code: string; name: string; detail: string }>;
  narrationText: string;
  accentHex: string;
  avatarFileName: string;
  backdropFile?: string;
}

export const PEKE_GYM_MANDATORY_WARNING =
  'AVISO OBLIGATORIO · ZONA SIN MONITOR NI PERSONAL DEL CENTRO: Los pequeños deben permanecer siempre bajo la exclusiva vigilancia y responsabilidad de sus padres o tutores.';

export const TORO_PROMO_VIDEO_MP4_FILE =
  'Video-Promo-Instalaciones-Toro-FitnessDreams-Enceladus.mp4';
export const TORO_PROMO_VIDEO_WEBM_FILE =
  'Video-Promo-Instalaciones-Toro-FitnessDreams-Enceladus.webm';
export const TORO_PROMO_VIDEO_POSTER_FILE = 'toro-promo-video-poster.png';
export const TORO_PROMO_VIDEO_META_FILE = 'toro-promo-video-meta.json';

export const ZONE_SIGNAGE_SPECS: ZoneSignageSpec[] = [
  {
    zoneId: 'recepcion',
    badgeNumber: '01',
    vinylTitle: 'RECEPCIÓN & ACCESO QR',
    vinylSubtitle: 'Tornos Inteligentes · Atención al Socio',
    directionHint: 'Acceso principal · Mostrador central',
    schedule: '06:00 – 23:00',
    accentHex: '#0EA5E9',
    legendSide: 'left',
    toroPersonaLabel: 'Toro Recepción · Control QR',
    avatarFileName: 'toro_zona_recepcion_1796659148553.jpg',
    keyHighlights: [
      'Acceso rápido sin contacto con tu Pase QR en el móvil',
      'Gestión de cuotas, renovaciones, taquillas y Pases de Cortesía',
      'Atención personalizada y resolución de dudas del club',
    ],
    memberRules: [
      'Lleva tu Pase QR listo antes de pasar el torno',
      'Comprueba tu estado verde al día en la App Socio',
      'Invita hasta 2 amigos al mes con Pase de Cortesía',
    ],
  },
  {
    zoneId: 'cardio',
    badgeNumber: '02',
    vinylTitle: 'ZONA CARDIO PANORÁMICA',
    vinylSubtitle: 'Línea Cardiovascular Telju Health & Ciclo Indoor',
    directionHint: 'Perímetro curvo frontal',
    schedule: '06:00 – 23:00',
    accentHex: '#00A8FF',
    legendSide: 'left',
    toroPersonaLabel: 'Toro Cardio · Bici & Resistencia',
    avatarFileName: 'toro_zona_cardio_1796659143083.jpg',
    keyHighlights: [
      'Cintas de correr Telju 4HP4TN con inclinación hasta 15%',
      'Elípticas autogeneradas 4HP4EN y bicicletas 4HP4VN / 4HP4RN',
      'Bicicletas de Ciclo Indoor profesional 4CA2000 para HIIT',
    ],
    memberRules: [
      'Uso obligatorio de toalla sobre el manillar y consola',
      'Limpia la máquina con spray higienizante al terminar',
      'Calzado deportivo limpio exclusivo de interior',
    ],
  },
  {
    zoneId: 'fuerza-telju',
    badgeNumber: '03',
    vinylTitle: 'SALA FUERZA TELJU & PIERNAS',
    vinylSubtitle: 'Biomecánica Telju Shock & Palanca Plate-Loaded',
    directionHint: 'Ala sur · Maquinaria guiada y carga de discos',
    schedule: '06:00 – 23:00',
    accentHex: '#00A8FF',
    legendSide: 'left',
    toroPersonaLabel: 'Toro Piernas & Fuerza · Sentadilla & Telju',
    avatarFileName: 'toro_zona_piernas_1796659144179.jpg',
    keyHighlights: [
      'Tren inferior: Glute-Up 4SHP10/0, Prensa 45° 4SHO053/0, Jaca y Péndulo',
      'Tren superior: Press Banca 4SHP01/0, Hombro 4SHP03/0 y Jalón 4SHP05/0',
      'Cruce de poleas 8 estaciones 4SHO026/1 y torre 4 estaciones',
    ],
    memberRules: [
      'Coloca tu toalla siempre sobre respaldos y asientos',
      'Descarga los discos olímpicos al finalizar tu serie',
      'Comparte la estación en horas punta entre descansos',
    ],
  },
  {
    zoneId: 'peso-libre',
    badgeNumber: '04',
    vinylTitle: 'PESO LIBRE Y MANCUERNAS',
    vinylSubtitle: 'Iron Captain · Bancos Olímpicos · Reto 70 kg',
    directionHint: 'Ala norte · Zona de hierro y barras olímpicas',
    schedule: '06:00 – 23:00',
    accentHex: '#33C1FF',
    legendSide: 'left',
    toroPersonaLabel: 'Toro Hierro · Mancuernas & Pedestal 70 kg',
    avatarFileName: 'toro_avatar_mancuernas_1796163008018.jpg',
    keyHighlights: [
      'Mancuernero completo Iron Captain de 2 kg a 50 kg',
      'Multipower 4SHO004/0, Bancos Olímpicos 4SHO073/0 y Banco Scott',
      'Pedestal oficial del Desafío Mancuerna de 70 kg FitnessDreams',
    ],
    memberRules: [
      'Devuelve cada mancuerna y disco a su número exacto',
      'Usa cierres de seguridad en barras olímpicas',
      'Controla la bajada del peso sobre el suelo técnico',
    ],
  },
  {
    zoneId: 'funcional',
    badgeNumber: '05',
    vinylTitle: 'ZONA FUNCIONAL & HÍBRIDO',
    vinylSubtitle: 'TRX · Battle Ropes · Kettlebells · Pliometría',
    directionHint: 'Carril central técnico',
    schedule: '06:00 – 23:00',
    accentHex: '#38BDF8',
    legendSide: 'left',
    toroPersonaLabel: 'Toro Funcional · Battle Ropes & Híbrido',
    avatarFileName: 'toro_zona_funcional_1796659143845.jpg',
    keyHighlights: [
      'Cuerdas de batalla 1DIS0165 y TRX Suspension Trainer 1DIS0119',
      'Cajones pliométricos de madera 1DIS0122 y Power Bags 5–25 kg',
      'Kettlebells de fundición Iron Captain 8–24 kg y espaldera',
    ],
    memberRules: [
      'Respeta el pasillo de paso durante circuitos metabólicos',
      'Recoge cuerdas, kettlebells y cajones en su estantería',
      'Mantén el suelo seco y libre de obstáculos',
    ],
  },
  {
    zoneId: 'multifuncion',
    badgeNumber: '06',
    vinylTitle: 'SALA MULTIFUNCIÓN · COMBATE',
    vinylSubtitle: 'Tatami Profesional · Jiu-Jitsu · Boxeo · Jumping',
    directionHint: 'Fondo este · Acceso por pasillo azul',
    schedule: 'Clases 08:00 – 21:30',
    accentHex: '#EAB308',
    legendSide: 'right',
    toroPersonaLabel: 'Toro Combate · Tatami Jiu-Jitsu & Boxeo',
    avatarFileName: 'toro_avatar_jiujitsu_1795893745555.jpg',
    keyHighlights: [
      'Jiu-Jitsu Brasileño (Gi & No-Gi) con Sensei Pepe sobre tatami',
      'Boxeo técnico y saco pesado con Coach de Boxeo',
      'Jumping Fitness de alta energía y bajo impacto articular',
    ],
    memberRules: [
      'Acceso exclusivo con reserva previa en la App Socio',
      'En tatami: pies descalzos o calzado específico de combate',
      'Puntualidad: llega 5 minutos antes del inicio de clase',
    ],
  },
  {
    zoneId: 'cafeteria',
    badgeNumber: '07',
    vinylTitle: 'FIT CAFÉ · CARTA DISCO 20 KG',
    vinylSubtitle: 'Nutrición Saludable · Batidos · Café de Especialidad',
    directionHint: 'Zona central junto a Recepción y Peke Gym',
    schedule: '07:30 – 22:00',
    accentHex: '#22D3EE',
    legendSide: 'right',
    toroPersonaLabel: 'Toro Barista · Fit Café & Proteína',
    avatarFileName: 'toro_zona_cafeteria_1796659146207.jpg',
    keyHighlights: [
      'Batidos proteicos Blue Power Recovery y Pro-Coffee recién hechos',
      'Paninis fit en 3 minutos y Bowls Skyr con carta de macros QR',
      'Suma Puntos QR en cada consumición para canjear premios',
    ],
    memberRules: [
      'Presenta tu QR de socio para sumar puntos en cada compra',
      'Zona sin humos 100% saludable',
      'No introducir envases de vidrio en la sala de pesas',
    ],
  },
  {
    zoneId: 'peke-gym',
    badgeNumber: '08',
    vinylTitle: 'PEKE GYM · ZONA INFANTIL 3×3 M',
    vinylSubtitle: 'Mini Gym de Juguete Marca Telju',
    directionHint: 'Esquina acotada junto a Fit Café',
    schedule: '06:00 – 23:00',
    accentHex: '#38BDF8',
    legendSide: 'right',
    toroPersonaLabel: 'Toro Cachorro · Mini Gym Telju',
    avatarFileName: 'toro_cachorro_peke_gym_v2_1796670942064.jpg',
    keyHighlights: [
      'Espacio infantil acotado de 3×3 metros con visibilidad directa',
      'Mini mancuernas y equipamiento de juguete seguro marca Telju',
      'Pensado para que los pequeños se entretengan mientras entrenas',
    ],
    memberRules: [
      'Uso exclusivo para niños acompañados de padres o tutores',
      'Prohibido introducir pesas o discos de la sala de adultos',
      'Mantener el área ordenada y segura en todo momento',
    ],
    mandatoryWarning: PEKE_GYM_MANDATORY_WARNING,
  },
  {
    zoneId: 'vestuarios',
    badgeNumber: '09',
    vinylTitle: 'VESTUARIOS BLUE EDITION',
    vinylSubtitle: 'Taquillas · Duchas Individuales · Confort Club',
    directionHint: 'Pasillo central · Acceso directo a salas',
    schedule: '06:00 – 23:00',
    accentHex: '#2563EB',
    legendSide: 'right',
    toroPersonaLabel: 'Toro Blue Edition · Taquillas & Duchas',
    avatarFileName: 'toro_zona_vestuarios_1796659148721.jpg',
    keyHighlights: [
      'Vestuarios masculino y femenino con iluminación azul corporativa',
      'Taquillas personales amplias con opción de alquiler mensual',
      'Duchas individuales, secadores profesionales y diseño acústico',
    ],
    memberRules: [
      'Usa chanclas obligatoriamente en la zona de duchas',
      'Deja tu taquilla libre al salir salvo alquiler mensual activo',
      'Cuida las instalaciones como tu propia casa',
    ],
  },
];

export function getZoneSignageSpec(zoneId: GymZoneId): ZoneSignageSpec {
  const found = ZONE_SIGNAGE_SPECS.find((s) => s.zoneId === zoneId);
  if (!found) {
    return ZONE_SIGNAGE_SPECS[0];
  }
  return found;
}

export const TORO_PROMO_VOICE_STYLE =
  'Native Castilian Spanish (Spain, peninsular Spanish accent ONLY, completely neutral Iberian Spanish with zero Latin American or foreign accent). Energetic, charismatic, motivating Spanish personal trainer and gym coach speaking directly to future members as the Bull mascot of FitnessDreams Benidorm. Natural, punchy, confident commercial cadence with crisp Castilian pronunciation of z and c.';

export const TORO_PROMO_VIDEO_CHAPTERS: ToroPromoChapterSpec[] = [
  {
    id: '00_intro',
    order: 0,
    label: 'Bienvenida del Toro',
    badge: 'FITNESSDREAMS BENIDORM',
    shotATitle: '¡BIENVENIDO A FITNESSDREAMS!',
    shotASubtitle: 'El Toro te enseña el club por dentro · Equipamiento oficial Telju',
    shotAQuote: '«¡Qué pasa, equipo! Soy el Toro de FitnessDreams Benidorm. Acompáñame a recorrer cada rincón de nuestras instalaciones.»',
    shotBTitle: 'TU NUEVO CLUB EN BENIDORM',
    shotBSubtitle: '9 zonas diseñadas para entrenar al máximo nivel',
    shotBMachines: [
      { code: 'TELJU', name: 'Maquinaria Oficial Telju Design Gym', detail: 'Líneas Health, Shock y Plate-Loaded de competición' },
      { code: '06–23H', name: 'Horario Amplio Todos los Días', detail: 'Acceso ágil con Pase QR desde tu App Socio' },
      { code: '9 ZONAS', name: 'Fuerza, Cardio, Combate y Fit Café', detail: 'Incluye Tatami, Boxeo, Jumping y Peke Gym infantil' },
    ],
    narrationText:
      '¡Qué pasa, equipo! Soy el Toro de FitnessDreams Benidorm y hoy voy a ser tu entrenador guía por todo el gimnasio. Prepárate para conocer nuestras nueve zonas oficiales equipadas con maquinaria Telju de última generación. ¡Arrancamos el recorrido!',
    accentHex: '#00A8FF',
    avatarFileName: 'toro_avatar_premium_campeon_1796579486550.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
  {
    id: '01_recepcion',
    order: 1,
    zoneId: 'recepcion',
    label: '01 · Recepción y QR',
    badge: 'ZONA 01 · ACCESO',
    shotATitle: 'RECEPCIÓN & CONTROL QR',
    shotASubtitle: 'Entra sin esperas con tu móvil y empieza a entrenar',
    shotAQuote: '«Aquí empezamos fuerte: pasas tu Pase Q R por el torno, luz verde y en un segundo ya estás dentro de sala.»',
    shotBTitle: 'TECNOLOGÍA Y ATENCIÓN AL SOCIO',
    shotBSubtitle: 'Mostrador inteligente y control total desde tu App',
    shotBMachines: [
      { code: 'QR / NFC', name: 'Tornos Inteligentes Sin Contacto', detail: 'Validación instantánea sincronizada con tu cuota al día' },
      { code: 'APP SOCIO', name: 'Aro de Constancia y Reservas', detail: 'Cada entrada suma asistencia, puntos y retos del club' },
      { code: 'CORTESÍA', name: 'Pases de Invitación para Amigos', detail: 'Trae a entrenar a quien quieras con pase QR de un día' },
    ],
    narrationText:
      'Primera parada: nuestra Recepción con acceso inteligente por código Q R. Nada más llegar acercas tu móvil al torno, se enciende la luz verde y entras directo a entrenar sin colas, con nuestro equipo siempre listo para asesorarte en cuotas, taquillas o pases de cortesía.',
    accentHex: '#0EA5E9',
    avatarFileName: 'toro_zona_recepcion_1796659148553.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
  {
    id: '02_cardio',
    order: 2,
    zoneId: 'cardio',
    label: '02 · Zona Cardio',
    badge: 'ZONA 02 · CARDIO',
    shotATitle: 'ZONA CARDIO PANORÁMICA',
    shotASubtitle: 'El Toro en la bici abre la zona cardiovascular Telju Health',
    shotAQuote: '«¡A darle caña al corazón! Aquí me tienes en la bici de ciclo indoor abriendo nuestra Zona Cardio panorámica.»',
    shotBTitle: 'MAQUINARIA CARDIO TELJU HEALTH',
    shotBSubtitle: 'Resistencia, quema calórica y calentamiento profesional',
    shotBMachines: [
      { code: '4HP4TN', name: 'Cintas de Correr Telju Health', detail: 'Inclinación hasta el 15% y velocidad hasta 20 km/h' },
      { code: '4HP4EN', name: 'Elípticas Autogeneradas Health', detail: 'Cardio fluido multinivel con impacto cero en rodillas' },
      { code: '4CA2000', name: 'Ciclo Indoor Profesional & Bicis 4HP4', detail: 'Volante de inercia para sprints HIIT, verticales y reclinadas' },
    ],
    narrationText:
      '¡A darle caña al corazón! Aquí me tienes subido a la bici presentando la Zona Cardio Panorámica. Mira qué despliegue de máquinas Telju Health: cintas de correr cuatro H P cuatro T N con quince por ciento de inclinación, elípticas autogeneradas sin impacto y bicicletas de ciclo indoor profesionales para quemar al máximo.',
    accentHex: '#00A8FF',
    avatarFileName: 'toro_zona_cardio_1796659143083.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
  {
    id: '03_fuerza_telju',
    order: 3,
    zoneId: 'fuerza-telju',
    label: '03 · Fuerza Telju y Piernas',
    badge: 'ZONA 03 · FUERZA',
    shotATitle: 'SALA FUERZA TELJU & PIERNAS',
    shotASubtitle: 'Biomecánica pura: Telju Shock y Palanca Plate-Loaded',
    shotAQuote: '«¡Día de pierna y fuerza de verdad! Biomecánica brutal de Telju para construir músculo con total seguridad.»',
    shotBTitle: 'MAQUINARIA TELJU SHOCK & PALANCA',
    shotBSubtitle: 'Estaciones convergentes de discos y poleas multipuesto',
    shotBMachines: [
      { code: '4SHP10/0', name: 'Glute-Up · Prensa 45° · Jaca · Péndulo', detail: 'Tren inferior completo con carga de discos olímpicos' },
      { code: '4SHP01/0', name: 'Press Banca, Hombro y Jalón Convergentes', detail: 'Recorrido natural de palanca para pecho, espalda y hombro' },
      { code: '4SHO026/1', name: 'Cruce Poleas 8 Estaciones y Shock Placas', detail: 'Sin esperas: 8 estaciones, extensión cuádriceps, femoral y glúteo' },
    ],
    narrationText:
      'Llegamos al corazón del club: la Sala de Fuerza Telju Shock y Palanca. Aquí me pillas metiendo sentadilla a tope porque tenemos un arsenal brutal para pierna y tren superior: Glute Up, Prensa inclinada de cuarenta y cinco grados, Jaca, Sentadilla Péndulo, prensas convergentes de discos y un cruce de poleas de ocho estaciones.',
    accentHex: '#00A8FF',
    avatarFileName: 'toro_zona_piernas_1796659144179.jpg',
    backdropFile: 'public/assets/aistudio/fitnessdreams-dosier-01-sala-pedestal_6a2951f0.jpg',
  },
  {
    id: '04_peso_libre',
    order: 4,
    zoneId: 'peso-libre',
    label: '04 · Peso Libre',
    badge: 'ZONA 04 · HIERRO',
    shotATitle: 'PESO LIBRE Y MANCUERNAS',
    shotASubtitle: 'Hierro puro Iron Captain y el mítico Reto de 70 kg',
    shotAQuote: '«Si te gusta el hierro de verdad, esta es tu casa: mancuernas hasta cincuenta kilos y nuestro Pedestal de setenta.»',
    shotBTitle: 'EQUIPAMIENTO OLÍMPICO & PEDESTAL 70 KG',
    shotBSubtitle: 'Mancuernero completo, barras olímpicas y bancos Telju',
    shotBMachines: [
      { code: '2–50 KG', name: 'Mancuernero Completo Iron Captain', detail: 'Parejas calibradas de 2 a 50 kg + Bancos regulables 4SHO080/2' },
      { code: '4SHO004/0', name: 'Multipower y Bancos Olímpicos Telju', detail: 'Press banca 4SHO073/0, Inclinado 4SHO075/0 y Banco Scott' },
      { code: 'RETO 70 KG', name: 'Pedestal Oficial Mancuerna 70 kg', detail: '¿Te atreves a levantarla y entrar en el ranking del club?' },
    ],
    narrationText:
      'Si lo tuyo es el hierro puro, te va a encantar nuestra Zona de Peso Libre. Tienes un mancuernero completo Iron Captain de dos a cincuenta kilos, bancos olímpicos Telju, Multipower, Banco Scott y nuestro legendario Pedestal con la Mancuerna de setenta kilos. ¿Te atreves con el reto?',
    accentHex: '#33C1FF',
    avatarFileName: 'toro_avatar_mancuernas_1796163008018.jpg',
    backdropFile: 'public/assets/aistudio/fitnessdreams-dosier-03-reto-70kg-evento_f77cb878.jpg',
  },
  {
    id: '05_funcional',
    order: 5,
    zoneId: 'funcional',
    label: '05 · Zona Funcional',
    badge: 'ZONA 05 · HÍBRIDO',
    shotATitle: 'ZONA FUNCIONAL & HÍBRIDO',
    shotASubtitle: 'Potencia, resistencia metabólica y movilidad sin límites',
    shotAQuote: '«¡Sube las pulsaciones! Agarra las cuerdas de batalla y prepárate para circuitos híbridos que te ponen a cien.»',
    shotBTitle: 'ESTACIÓN FUNCIONAL IRON CAPTAIN',
    shotBSubtitle: 'Suelo técnico preparado para entrenamientos metabólicos',
    shotBMachines: [
      { code: '1DIS0165', name: 'Battle Ropes & TRX Suspension 1DIS0119', detail: 'Intervalos de alta intensidad y entrenamiento en suspensión' },
      { code: '1DIS0122', name: 'Cajones Pliométricos & Power Bags 5–25 kg', detail: 'Saltos explosivos, cargadas y circuitos funcionales completos' },
      { code: '1DIS0138', name: 'Kettlebells de Fundición 8–24 kg', detail: 'Swings, movilidad articular, core y preparación híbrida' },
    ],
    narrationText:
      'Ahora pasamos al carril central: la Zona Funcional e Híbrido. Aquí sacudimos las cuerdas de batalla y trabajamos potencia pura con T R X de suspensión, cajones pliométricos de madera, Power Bags hasta veinticinco kilos y kettlebells de fundición sobre suelo técnico.',
    accentHex: '#38BDF8',
    avatarFileName: 'toro_zona_funcional_1796659143845.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
  {
    id: '06_multifuncion',
    order: 6,
    zoneId: 'multifuncion',
    label: '06 · Sala Multifunción',
    badge: 'ZONA 06 · COMBATE',
    shotATitle: 'SALA MULTIFUNCIÓN · TATAMI',
    shotASubtitle: 'Jiu-Jitsu Brasileño, Boxeo y Jumping Fitness',
    shotAQuote: '«Me pongo el kimono porque entramos en la Sala Multifunción: tatami profesional, sacos de boxeo y energía a tope.»',
    shotBTitle: 'CLASES DIRIGIDAS CON RESERVA EN APP',
    shotBSubtitle: 'Disciplinas exclusivas con entrenadores especializados',
    shotBMachines: [
      { code: 'JIU-JITSU', name: 'Brazilian Jiu-Jitsu (Gi & No-Gi)', detail: 'Tatami profesional de alta densidad con Sensei Pepe' },
      { code: 'BOXEO', name: 'Boxeo Técnico y Trabajo de Saco', detail: 'Técnica, coordinación y fondo físico con Coach de Boxeo' },
      { code: 'JUMPING', name: 'Jumping Fitness / Body Jump', detail: 'Sesiones de máxima quema calórica con bajo impacto articular' },
    ],
    narrationText:
      'Me pongo el kimono porque entramos en la Sala Multifunción. Un espacio brutal con tatami profesional para clases de Jiu Jitsu Brasileño, sacos pesados para Boxeo técnico y camas elásticas de Jumping Fitness. Reserva tu plaza en un toque desde la app y entrena con nuestros profesores.',
    accentHex: '#EAB308',
    avatarFileName: 'toro_avatar_jiujitsu_1795893745555.jpg',
    backdropFile: 'src/assets/images/jiujitsu_class_banner_1796645100611.jpg',
  },
  {
    id: '07_cafeteria',
    order: 7,
    zoneId: 'cafeteria',
    label: '07 · Fit Café',
    badge: 'ZONA 07 · NUTRICIÓN',
    shotATitle: 'FIT CAFÉ · CARTA DISCO 20 KG',
    shotASubtitle: 'Tu barra saludable de batidos, café de especialidad y macros',
    shotAQuote: '«Después de entrenar toca recargar gasolina limpia: pásate por Fit Café a por tu batido de proteína recién hecho.»',
    shotBTitle: 'CARTA DISCO OLÍMPICO 20 KG CON QR',
    shotBSubtitle: '100% saludable, sin humos y con puntos para socios',
    shotBMachines: [
      { code: 'PRO-SHAKE', name: 'Blue Power Recovery & Pro-Coffee', detail: 'Batidos de proteína premium y café de especialidad al momento' },
      { code: 'FIT FOOD', name: 'Paninis Fit en 3 Min y Bowls Skyr', detail: 'Alimentación saludable lista al terminar tu sesión' },
      { code: 'QR MACROS', name: 'Carta Disco 20 kg + Puntos Socio', detail: 'Escanea el QR para ver calorías y acumula puntos canjeables' },
    ],
    narrationText:
      'El entreno no termina hasta que recuperas bien. Por eso tenemos nuestro Fit Café con carta en forma de disco de veinte kilos: batidos proteicos Blue Power, Pro Coffee, paninis fit en tres minutos y bowls de Skyr, todo saludable, sin humos y sumando puntos con tu código Q R.',
    accentHex: '#22D3EE',
    avatarFileName: 'toro_zona_cafeteria_1796659146207.jpg',
    backdropFile: 'public/assets/aistudio/fitnessdreams-cafeteria-01-disco-20kg-cerrado_6c395960.jpg',
  },
  {
    id: '08_peke_gym',
    order: 8,
    zoneId: 'peke-gym',
    label: '08 · Peke Gym 3×3 m',
    badge: 'ZONA 08 · FAMILIAS',
    shotATitle: 'PEKE GYM · ZONA INFANTIL 3×3 M',
    shotASubtitle: 'El Toro Cachorro presenta nuestro mini gym de juguete Telju',
    shotAQuote: '«¡Y para los más peques de la casa, el Peke Gym junto a Fit Café con mini mancuernas de juguete marca Telju!»',
    shotBTitle: 'ESPACIO ACOTADO DE 3×3 METROS',
    shotBSubtitle: 'Visible junto a cafetería · Siempre bajo vigilancia de los padres',
    shotBMachines: [
      { code: '3×3 M', name: 'Mini Gym de Juguete Marca Telju', detail: 'Mini mancuernas y estaciones infantiles seguras para jugar' },
      { code: 'FAMILIA', name: 'Ubicado en Esquina Junto a Fit Café', detail: 'Visibilidad directa para entrenar tranquilo en familia' },
      { code: 'AVISO', name: 'Sin Monitor · Vigilancia de Padres', detail: 'Zona sin personal del centro: menores siempre bajo tutela familiar' },
    ],
    narrationText:
      '¿Vienes con niños? Mira qué rincón tan especial hemos preparado junto a la cafetería: el Peke Gym de tres por tres metros, con un mini gym de juguete marca Telju para que se entretengan mientras entrenas. Recuerda siempre que es una zona sin monitor y los peques están en todo momento bajo la vigilancia de sus padres.',
    accentHex: '#38BDF8',
    avatarFileName: 'toro_cachorro_peke_gym_v2_1796670942064.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
  {
    id: '09_vestuarios',
    order: 9,
    zoneId: 'vestuarios',
    label: '09 · Vestuarios Blue Edition',
    badge: 'ZONA 09 · CONFORT',
    shotATitle: 'VESTUARIOS BLUE EDITION',
    shotASubtitle: 'Duchas individuales, taquillas amplias y diseño exclusivo',
    shotAQuote: '«Para cerrar el entrenamiento como un campeón, unos vestuarios impecables con el sello azul de FitnessDreams.»',
    shotBTitle: 'COMODIDAD Y SERVICIOS DE CLUB PREMIUM',
    shotBSubtitle: 'Acceso directo desde sala de pesas y Sala Multifunción',
    shotBMachines: [
      { code: 'TAQUILLAS', name: 'Taquillas Amplias de Alta Capacidad', detail: 'Uso diario gratuito y opción de taquilla fija mensual' },
      { code: 'DUCHAS', name: 'Duchas Individuales & Secadores Pro', detail: 'Confort térmico, diseño acústico e higiene cuidada al detalle' },
      { code: 'BLUE LED', name: 'Estética Corporativa Blue Edition', detail: 'Vestuarios masculino y femenino con acceso directo a sala' },
    ],
    narrationText:
      'Y para rematar tu sesión como te mereces, nuestros Vestuarios Blue Edition: amplios, luminosos, con duchas individuales, secadores profesionales y taquillas de gran capacidad con opción de alquiler fijo mensual para que no cargues con la mochila.',
    accentHex: '#2563EB',
    avatarFileName: 'toro_zona_vestuarios_1796659148721.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
  {
    id: '10_cierre',
    order: 10,
    label: 'Cierre · Ven a Conocernos',
    badge: 'ÚNETE AL CLUB',
    shotATitle: 'ENTRENA COMO UN TORO',
    shotASubtitle: 'FitnessDreams Benidorm · Maquinaria Telju · App Oficial',
    shotAQuote: '«Ya conoces tu nueva casa. Pide tu pase de prueba, ven a probar las máquinas y nos vemos entrenando en sala.»',
    shotBTitle: 'TE ESPERAMOS EN BENIDORM',
    shotBSubtitle: 'Horario 06:00 a 23:00 · Cuotas Gym, Jiu-Jitsu, Boxeo y Premium',
    shotBMachines: [
      { code: 'GYM 45€', name: 'Mensual, Trimestral, Semestral y Anual', detail: 'Descuentos para Familias, Jubilados y Cuerpos de Seguridad' },
      { code: 'PREMIUM', name: 'Plan Campeón 75€/mes (Gym + Actividad)', detail: 'Acceso total a sala Telju más Jiu-Jitsu o Boxeo incluido' },
      { code: 'PRUÉBALO', name: 'Pide tu Pase de Cortesía en Recepción', detail: 'FitnessDreams Benidorm · ¡Ven a entrenar con el Toro!' },
    ],
    narrationText:
      'Ya has visto por dentro todo lo que te espera en FitnessDreams Benidorm: la mejor maquinaria Telju, clases de Jiu Jitsu y Boxeo, Fit Café, Peke Gym y un ambiente brutal de entrenamiento. Pásate hoy mismo, pide tu pase de prueba y ven a entrenar como un auténtico toro. ¡Te esperamos en sala!',
    accentHex: '#F59E0B',
    avatarFileName: 'toro_avatar_premium_campeon_1796579486550.jpg',
    backdropFile: 'public/assets/images/fitnessdreams_sala_3d_render.jpg',
  },
];
