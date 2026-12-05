import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import { GoogleGenAI } from '@google/genai';
import { synthesizeCommercialFitnessTrack } from './spotAudioBuilder';
import type { TutorialAppKey } from '../utils/appTutorials';

const execFileAsync = promisify(execFile);

export interface AppTutorialCue {
  id: string;
  slides: string[];
  text: string;
}

export type MobileTutorialAppKey = Exclude<TutorialAppKey, 'gestion' | 'lector-qr'>;

export interface AppTutorialBuildSpec {
  appKey: MobileTutorialAppKey;
  outputFileName: string;
  voiceStyle: string;
  cues: AppTutorialCue[];
}

export const APP_TUTORIAL_SPECS: Record<MobileTutorialAppKey, AppTutorialBuildSpec> = {
  socio: {
    appKey: 'socio',
    outputFileName: 'Video-Guia-Completa-App-Socio.webm',
    voiceStyle:
      'Warm, energetic, crystal-clear Castilian Spanish male fitness coach and club host explaining step by step on a smartphone how a gym member uses every screen of the FitnessDreams member app. Natural, confident, motivating tutorial pacing.',
    cues: [
      {
        id: 'socio_paso1_inicio_qr',
        slides: ['slide01.png', 'slide02.png'],
        text: '¡Bienvenido a la App de Socios de FitnessDreams Benidorm! Vamos a recorrerla desde cero con el ejemplo real de Alex Navarro, alias ToroAlex, socio número cero cuarenta y dos. Nada más abrir la pantalla de Inicio tienes tu Pase Q R de acceso al gimnasio. Cuando lo pasas por el torno, la luz verde te abre el paso y suma tu sesión automáticamente a tu Aro de Constancia, que puedes consultar en vista Semanal, Mensual o Anual.',
      },
      {
        id: 'socio_paso2_perfil_bonos_puntos',
        slides: ['slide03.png'],
        text: 'Paso dos: pulsa arriba en Mi Perfil. Aquí ves tu número de socio, editas tu alias público para los rankings del club y compruebas tu tipo de membresía, tu día de cobro y si estás al corriente. Justo debajo tienes tus Bonos Toro de Jiu-Jitsu, Boxeo y Jumping con sus fichas de avatar en kimono, guantes o cama elástica: cada clase que gastas pierde el color para saber siempre cuántas te quedan, junto a tus Puntos Q R por compras en tienda, suplementación o Fit Café.',
      },
      {
        id: 'socio_paso3_entreno_y_coach',
        slides: ['slide04.png', 'slide05.png', 'slide06.png'],
        text: 'Paso tres: pulsa Iniciar entrenamiento para entrar en Entreno. Tienes dos caminos: entrenar por tu cuenta eligiendo grupo muscular entre maquinaria Telju oficial, mancuernas, barra o polea con tus series, repeticiones, peso y descanso; o pulsar Pedir rutina a tu Coach. Ahí ves en directo qué coach está disponible en sala según Recepción, abres las rutinas oficiales con pirámides y cardio, envías mensajes o notas de voz a tu entrenador y cuentas con el Chat de Recepción para dudas de cuotas o bonos.',
      },
      {
        id: 'socio_paso4_clases_y_mapa',
        slides: ['slide07.png', 'slide08.png'],
        text: 'Paso cuatro: en la pestaña Clases reservas en un toque tu plaza en Toro Jiu-Jitsu, Toro Boxeo o Toro Jumping viendo el aforo libre en tiempo real y descontando automáticamente tu ficha del bono o tu cuota Premium. Y en la pestaña Mapa recorres el plano tres D interactivo de las ocho zonas Telju de Benidorm y la carta de nuestro Fit Café Disco veinte kilos.',
      },
      {
        id: 'socio_paso5_club_tablon_buzon',
        slides: ['slide09.png', 'slide10.png'],
        text: 'Paso cinco: en Club compites con tu alias en el Desafío Mancuerna de setenta kilos y los rankings del gimnasio, escaneas el Q R de tus amigos en Gym Bro para lanzar retos uno contra uno, revisas el Tablón Digital con filtros de Eventos, Clases, D J y Horarios, y envías sugerencias privadas al club donde solo tú ves tus mensajes y la respuesta de Dirección. ¡Todo listo para entrenar en FitnessDreams!',
      },
    ],
  },
  coach: {
    appKey: 'coach',
    outputFileName: 'Video-Guia-Completa-App-Coach.webm',
    voiceStyle:
      'Warm, authoritative, clear Castilian Spanish male head coach explaining step by step on a smartphone how coaches Javi Busta and Joel operate their dedicated FitnessDreams Coach app. Natural, confident, practical tutorial pacing.',
    cues: [
      {
        id: 'coach_paso1_acceso_y_mi_app',
        slides: ['slide01.png'],
        text: '¡Hola equipo de entrenadores de FitnessDreams! Tanto la app de Coach Javi Busta como la de Coach Joel son idénticas y se instalan en el móvil con vuestra propia foto como icono. Al abrirla conectáis la cuenta de Google autorizada del club para sincronizar socios reales, activáis las notificaciones y arriba tenéis siempre el botón amarillo Mi App Socio por si queréis usar vuestro propio Pase Q R.',
      },
      {
        id: 'coach_paso2_ficha_360',
        slides: ['slide02.png'],
        text: 'Paso dos, con ejemplo real: buscamos a Alex Navarro, socio cero cuarenta y dos, y al pincharlo se abre su Ficha trescientos sesenta completa. De un vistazo ves su foto, si está al corriente de pago, qué clases ha reservado, cuántos Bonos Toro le quedan, qué días del mes ha venido al gimnasio y qué grupos musculares acaba de entrenar. Así sabes al instante que hoy tiene descansados Cuádriceps y Glúteo y nunca le repites músculo.',
      },
      {
        id: 'coach_paso3_constructor_piramides',
        slides: ['slide03.png', 'slide04.png', 'slide05.png'],
        text: 'Paso tres: creamos su rutina en el Constructor. Eliges frecuencia Diaria, Semanal, Mensual o Trimestral, tocas Cuádriceps y filtras entre Máquinas Telju, Mancuernas y Barra o Polea. Al pinchar Prensa Inclinada configuras de una a diez series en modo fijo o Pirámide Ascendente, Descendente, Doble o Manual, con peso, intensidad y descanso exacto. Añades el bloque de Cardio opcional y pulsas Enviar rutina exclusiva para que solo le llegue a Alex al instante.',
      },
      {
        id: 'coach_paso4_chat_y_demanda',
        slides: ['slide06.png', 'slide07.png'],
        text: 'Paso cuatro: en la pestaña Chat y Audios respondes texto y notas de voz de cada cliente con su Ficha trescientos sesenta visible arriba para no perder contexto. Y en Reservas y Demanda ves la gráfica semanal con las clases que más socios demandan y el listado real de personas apuntadas en cada sesión.',
      },
      {
        id: 'coach_paso5_tablon_y_buzon',
        slides: ['slide08.png', 'slide09.png'],
        text: 'Paso cinco: en la pestaña Tablón y Buzón, compartida con Dirección, publicáis nuevos anuncios de eventos con cartel o vídeo, horarios especiales, novedades de clases o sesiones de D J que se muestran al momento en la App de Socios, y respondéis directamente a las sugerencias privadas de los clientes. ¡Así trabajamos como un club de élite en FitnessDreams Benidorm!',
      },
    ],
  },
  direccion: {
    appKey: 'direccion',
    outputFileName: 'Video-Guia-Completa-App-Direccion.webm',
    voiceStyle:
      'Warm, authoritative, crisp Castilian Spanish male club director explaining step by step how to run Reception and Management on the FitnessDreams Dirección app across desktop and smartphone. Clear, executive, practical tutorial pacing.',
    cues: [
      {
        id: 'dir_paso1_recepcion_turno_avisos',
        slides: ['slide01.png', 'slide03.png'],
        text: '¡Bienvenido a la App de Dirección y Recepción de FitnessDreams! Identificable al instante por su icono dorado de Dirección, puedes instalarla en Windows, Mac, iPhone o Android. En Recepción seleccionas con un toque qué coach está disponible en sala en este horario, como Coach Joel o Javi Busta, y los socios lo ven en directo. Más abajo, el Panel de Avisos del Club concentra todas las alertas: impagos, socios en riesgo, clases llenas, clases por debajo del veinte por ciento y el aviso legal de fin de mes.',
      },
      {
        id: 'dir_paso2_alta_socio_bonos',
        slides: ['slide02.png'],
        text: 'Paso dos, ejemplo real de alta: registramos a Lucía Vidal Torres, alias LuciaFit, con su teléfono y correo. Elegimos su membresía entre Normal, Premium con tres clases semanales a elegir o Solo Bonos, le añadimos un Bono Toro de Jiu-Jitsu de ocho clases y al pulsar Dar de Alta el sistema le asigna automáticamente su número correlativo de socio F D cero cero setenta y nueve, que ya aparece en su perfil.',
      },
      {
        id: 'dir_paso3_usuarios_360_chat',
        slides: ['slide04.png', 'slide05.png'],
        text: 'Paso tres: en Usuarios y Chat buscas cualquier socio por nombre, alias o número y abres su expediente completo, compartido con los coaches: día de cobro, cambio de cuota al día o pendiente en un clic, clases contratadas, días del mes que ha entrenado y qué grupos musculares hizo, Bonos Toro restantes y retos cumplidos. Justo debajo tienes el Chat de Recepción para resolver dudas administrativas sin mezclarlo con rutinas.',
      },
      {
        id: 'dir_paso4_fichaje_y_lector_dual',
        slides: ['slide06.png', 'slide07.png', 'slide08.png', 'slide09.png'],
        text: 'Paso cuatro: en Fichaje Empleados cumples el control horario obligatorio por ley. Cada trabajador tiene su Q R personal para fichar entrada y salida, el sistema guarda cada jornada y el último día del mes te avisa para descargar el fichero C S V oficial. Además, el Lector Q R Dual diferencia dos modos: Modo uno para accesos de torno, probar altas nuevas y fichar empleados; y Modo dos para escanear al socio en tienda, suplementación o Fit Café y sumarle puntos al instante.',
      },
      {
        id: 'dir_paso5_tablon_estadisticas_retos',
        slides: ['slide10.png'],
        text: 'Paso cinco: desde Tablón y Buzón publicas eventos con cartel o vídeo y respondes sugerencias privadas de los socios. En Estadísticas y Aforo analizas la demanda semanal con alerta roja en cualquier clase por debajo del veinte por ciento de ocupación para decidir si cambiarla o sustituirla, y en Retos y Premios gestionas las campañas del club. ¡Control total de FitnessDreams desde cualquier pantalla!',
      },
    ],
  },
};

export function createGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY no está configurada en el servidor.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export async function getMediaDurationSeconds(filePath: string): Promise<number> {
  const { stdout } = await execFileAsync('ffprobe', [
    '-v',
    'error',
    '-show_entries',
    'format=duration',
    '-of',
    'default=noprint_wrappers=1:nokey=1',
    filePath,
  ]);
  const parsed = Number.parseFloat(stdout.trim());
  return Number.isFinite(parsed) && parsed > 0 ? parsed : 6.0;
}

export async function generateEnceladusVoiceClip(
  ai: GoogleGenAI,
  cue: AppTutorialCue,
  voiceStyle: string,
  outPath: string
): Promise<{ durationSec: number }> {
  const ttsModels = [
    'gemini-3.8-flash-lite-tts',
    'gemini-3.8-flash-tts',
  ];
  let base64Audio: string | undefined;
  let audioMimeType = 'audio/wav';
  let lastError: unknown;

  for (const model of ttsModels) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cue.text,
                speechMetadata: {
                  style: voiceStyle,
                },
              },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Enceladus' },
            },
          },
        },
      });
      const inlineData = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      if (inlineData?.data) {
        base64Audio = inlineData.data;
        audioMimeType = inlineData.mimeType || 'audio/wav';
        break;
      }
    } catch (err) {
      lastError = err;
    }
  }

  if (!base64Audio) {
    throw lastError instanceof Error
      ? lastError
      : new Error(`No audio data returned by Gemini TTS for cue ${cue.id}`);
  }

  const rawBuf = Buffer.from(base64Audio, 'base64');
  const isRiffWav = rawBuf.length > 12 && rawBuf.subarray(0, 4).toString('ascii') === 'RIFF';
  if (isRiffWav || audioMimeType.includes('wav')) {
    fs.writeFileSync(outPath, rawBuf);
  } else {
    const rawPcmPath = outPath.replace(/\.wav$/, '.pcm');
    fs.writeFileSync(rawPcmPath, rawBuf);
    await execFileAsync('ffmpeg', [
      '-y',
      '-f',
      's16le',
      '-ar',
      '24000',
      '-ac',
      '1',
      '-i',
      rawPcmPath,
      outPath,
    ]);
  }

  const trimmedPath = outPath.replace(/\.wav$/, '.trim.wav');
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    outPath,
    '-af',
    'silenceremove=start_periods=1:start_duration=0.05:start_threshold=-45dB:detection=peak,areverse,silenceremove=start_periods=1:start_duration=0.08:start_threshold=-45dB:detection=peak,areverse',
    trimmedPath,
  ]);

  fs.copyFileSync(trimmedPath, outPath);
  const durationSec = await getMediaDurationSeconds(outPath);
  return { durationSec };
}

export async function buildAppTutorialVideo(
  projectRoot: string,
  appKey: MobileTutorialAppKey,
  forceRegenerateClips = false
): Promise<{
  appKey: MobileTutorialAppKey;
  outputPath: string;
  artifactPath: string;
  durationSec: number;
  sizeBytes: number;
  cuesGenerated: number;
}> {
  const spec = APP_TUTORIAL_SPECS[appKey];
  const slidesDir = path.join(projectRoot, '.playwright-cli', 'tutorial-slides', appKey);
  const publicOutputPath = path.join(projectRoot, 'public', 'dossier', spec.outputFileName);
  const artifactOutputPath = path.join(
    projectRoot,
    '.aistudio',
    'artifacts',
    'computer_use',
    spec.outputFileName
  );

  for (const cue of spec.cues) {
    for (const slideName of cue.slides) {
      const fullSlidePath = path.join(slidesDir, slideName);
      if (!fs.existsSync(fullSlidePath)) {
        throw new Error(`Falta el fotograma ${slideName} para el vídeo ${appKey}`);
      }
    }
  }

  const workDir = path.join(projectRoot, '.playwright-cli', `tutorial-audio-${appKey}`);
  fs.mkdirSync(workDir, { recursive: true });

  let ai: GoogleGenAI | null = null;
  const clipItems: Array<{
    cue: AppTutorialCue;
    filePath: string;
    durationSec: number;
    startSec: number;
    slotDurationSec: number;
  }> = [];

  let cursorSec = 0.45;
  for (let i = 0; i < spec.cues.length; i++) {
    const cue = spec.cues[i];
    const filePath = path.join(workDir, `${cue.id}.wav`);
    let durationSec: number;
    if (!forceRegenerateClips && fs.existsSync(filePath)) {
      durationSec = await getMediaDurationSeconds(filePath);
    } else {
      if (!ai) {
        ai = createGeminiClient();
      }
      const res = await generateEnceladusVoiceClip(ai, cue, spec.voiceStyle, filePath);
      durationSec = res.durationSec;
    }

    const isLast = i === spec.cues.length - 1;
    const pauseAfterSec = isLast ? 1.35 : 0.65;
    const slotDurationSec = durationSec + pauseAfterSec;
    clipItems.push({
      cue,
      filePath,
      durationSec,
      startSec: cursorSec,
      slotDurationSec,
    });
    cursorSec += slotDurationSec;
  }

  const totalDurationSec = cursorSec + 0.35;

  // Step 1: Build exact-timed 720x1280 vertical mobile video synchronized to Enceladus audio cues
  const slidePlan: Array<{ filePath: string; durationSec: number }> = [];
  clipItems.forEach((item, idx) => {
    const count = item.cue.slides.length;
    const baseDur = idx === 0 ? item.slotDurationSec + 0.45 : item.slotDurationSec;
    const extraTail = idx === clipItems.length - 1 ? 0.35 : 0;
    const totalCueVisual = baseDur + extraTail;
    item.cue.slides.forEach((slideName) => {
      slidePlan.push({
        filePath: path.join(slidesDir, slideName),
        durationSec: Math.max(2.2, totalCueVisual / count),
      });
    });
  });

  const fadeSec = 0.35;
  const silentVideoPath = path.join(workDir, `${appKey}-silent.webm`);
  const videoInputs: string[] = [];
  const videoFilters: string[] = [];

  slidePlan.forEach((entry, idx) => {
    const clipDur = idx < slidePlan.length - 1 ? entry.durationSec + fadeSec : entry.durationSec;
    videoInputs.push('-loop', '1', '-t', clipDur.toFixed(3), '-i', entry.filePath);
    videoFilters.push(
      `[${idx}:v]scale=720:1280:force_original_aspect_ratio=decrease,pad=720:1280:(ow-iw)/2:(oh-ih)/2:color=#06080D,fps=30,format=yuv420p,setsar=1[v${idx}]`
    );
  });

  let currentLabel = '[v0]';
  let offsetAccum = 0;
  for (let i = 0; i < slidePlan.length - 1; i++) {
    offsetAccum += slidePlan[i].durationSec;
    const nextLabel = i === slidePlan.length - 2 ? '[vout]' : `[vx${i}]`;
    videoFilters.push(
      `${currentLabel}[v${i + 1}]xfade=transition=fade:duration=${fadeSec.toFixed(2)}:offset=${offsetAccum.toFixed(3)}${nextLabel}`
    );
    currentLabel = nextLabel;
  }

  await execFileAsync('ffmpeg', [
    '-y',
    ...videoInputs,
    '-filter_complex',
    videoFilters.join(';'),
    '-map',
    '[vout]',
    '-c:v',
    'libvpx-vp9',
    '-crf',
    '30',
    '-b:v',
    '0',
    '-deadline',
    'realtime',
    '-cpu-used',
    '6',
    '-pix_fmt',
    'yuv420p',
    silentVideoPath,
  ]);

  const actualVideoDurationSec = await getMediaDurationSeconds(silentVideoPath);

  // Step 2: Synthesize commercial fitness music bed
  const musicPath = path.join(workDir, `${appKey}-music.wav`);
  synthesizeCommercialFitnessTrack(musicPath, Math.max(actualVideoDurationSec, totalDurationSec) + 1.5);

  // Step 3: Mix Enceladus voice clips onto stereo stem at exact cue offsets
  const voiceStemPath = path.join(workDir, `${appKey}-voice-stem.wav`);
  const voiceInputs: string[] = [];
  const voiceFilters: string[] = [];
  const voiceMixTags: string[] = [];

  clipItems.forEach((item, idx) => {
    voiceInputs.push('-i', item.filePath);
    const delayMs = Math.round(item.startSec * 1000);
    voiceFilters.push(
      `[${idx}:a]aresample=48000,aformat=channel_layouts=stereo,highpass=f=80,equalizer=f=3000:t=q:w=1.2:g=2.2,acompressor=threshold=-18dB:ratio=3:attack=10:release=120,volume=1.65,adelay=${delayMs}|${delayMs}[v${idx}]`
    );
    voiceMixTags.push(`[v${idx}]`);
  });

  const targetTotalDur = Math.max(actualVideoDurationSec, totalDurationSec);
  voiceFilters.push(
    `${voiceMixTags.join('')}amix=inputs=${clipItems.length}:duration=longest:dropout_transition=0:normalize=0,apad=whole_dur=${targetTotalDur.toFixed(
      3
    )},atrim=0:${targetTotalDur.toFixed(3)}[voicestem]`
  );

  await execFileAsync('ffmpeg', [
    '-y',
    ...voiceInputs,
    '-filter_complex',
    voiceFilters.join(';'),
    '-map',
    '[voicestem]',
    '-ar',
    '48000',
    '-ac',
    '2',
    voiceStemPath,
  ]);

  // Step 4: Mux video + sidechain-ducked background music + Enceladus voiceover
  const tempOutputPath = path.join(workDir, spec.outputFileName);
  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    silentVideoPath,
    '-i',
    musicPath,
    '-i',
    voiceStemPath,
    '-filter_complex',
    [
      `[2:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,asplit=2[vsc][vmix]`,
      `[1:a]aformat=sample_fmts=fltp:sample_rates=48000:channel_layouts=stereo,volume=0.18,atrim=0:${actualVideoDurationSec.toFixed(3)}[mus]`,
      `[mus][vsc]sidechaincompress=threshold=0.015:ratio=7:attack=25:release=340:makeup=1[musduck]`,
      `[musduck][vmix]amix=inputs=2:duration=first:normalize=0,alimiter=limit=0.95[aout]`,
    ].join(';'),
    '-map',
    '0:v:0',
    '-map',
    '[aout]',
    '-c:v',
    'copy',
    '-c:a',
    'libopus',
    '-b:a',
    '128k',
    '-shortest',
    tempOutputPath,
  ]);

  fs.mkdirSync(path.dirname(publicOutputPath), { recursive: true });
  fs.copyFileSync(tempOutputPath, publicOutputPath);
  fs.mkdirSync(path.dirname(artifactOutputPath), { recursive: true });
  fs.copyFileSync(tempOutputPath, artifactOutputPath);

  const stats = fs.statSync(publicOutputPath);
  const finalDuration = await getMediaDurationSeconds(publicOutputPath);

  return {
    appKey,
    outputPath: publicOutputPath,
    artifactPath: artifactOutputPath,
    durationSec: finalDuration,
    sizeBytes: stats.size,
    cuesGenerated: clipItems.length,
  };
}
