import React, { useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ExternalLink,
  FileText,
  Lock,
  Scale,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AEPD_WEBSITE_URL,
  CURRENT_PRIVACY_POLICY_VERSION,
  PRIVACY_CONTROLLER_ADDRESS,
  PRIVACY_CONTROLLER_EMAIL,
  PRIVACY_CONTROLLER_NAME,
} from '../utils/privacyCompliance';

type PolicySectionTab = 'resumen' | 'completa' | 'imagen' | 'derechos';

interface PrivacyPolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  issuerCif?: string;
  initialTab?: PolicySectionTab;
}

export const PrivacyPolicyModal: React.FC<PrivacyPolicyModalProps> = ({
  isOpen,
  onClose,
  issuerCif,
  initialTab = 'resumen',
}) => {
  const [activeTab, setActiveTab] = useState<PolicySectionTab>(initialTab);

  if (!isOpen) return null;

  const cifDisplay = issuerCif?.trim()
    ? issuerCif.trim()
    : 'Disponible en recepción / factura oficial del club';

  return (
    <div
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="Política de Privacidad y Protección de Datos RGPD"
    >
      <div className="w-full max-w-3xl max-h-[92vh] rounded-2xl bg-[#0D121B] border border-[#00A8FF]/40 shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <header className="px-5 py-4 bg-[#070B12] border-b border-white/10 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-[11px] font-mono font-bold uppercase tracking-wider text-[#33C1FF] flex items-center gap-1.5">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>RGPD (UE 2016/679) · LOPDGDD (LO 3/2018) · LO 1/1982</span>
            </p>
            <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Política de Privacidad y Uso de Imagen
            </h2>
            <p className="text-xs text-slate-400">
              {PRIVACY_CONTROLLER_NAME} · Versión {CURRENT_PRIVACY_POLICY_VERSION}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar Política de Privacidad"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-white/8 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        {/* Tabs */}
        <div
          className="px-5 py-2.5 bg-[#0A0F18] border-b border-white/10 flex flex-wrap gap-2"
          role="tablist"
        >
          {(
            [
              { id: 'resumen', label: 'Capa 1 · Resumen', icon: FileText },
              { id: 'completa', label: 'Política Completa', icon: Lock },
              { id: 'imagen', label: 'Fotos e Imagen RRSS', icon: Camera },
              { id: 'derechos', label: 'Derechos ARCO-POL', icon: Scale },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#00A8FF] text-[#04070D]'
                    : 'bg-[#111927] text-slate-300 hover:text-white border border-white/10'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Scrollable Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs sm:text-sm text-slate-300 leading-relaxed">
          {activeTab === 'resumen' && (
            <div className="space-y-4">
              <div className="rounded-xl bg-emerald-950/35 border border-emerald-500/35 p-3.5 text-xs text-emerald-100">
                <strong className="text-emerald-300">Información clara en primera capa (Art. 13 RGPD):</strong>{' '}
                Esta tabla resume cómo protegemos tus datos personales y fotografías en{' '}
                <strong>{PRIVACY_CONTROLLER_NAME}</strong>. Ningún consentimiento opcional está
                premarcado y puedes revocarlos en un clic desde tu perfil.
              </div>

              <div className="rounded-xl border border-white/12 overflow-hidden divide-y divide-white/10">
                <div className="p-3.5 bg-[#080C14] grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4 font-bold text-white">Responsable del tratamiento</div>
                  <div className="sm:col-span-8 text-slate-300">
                    <strong className="text-white">{PRIVACY_CONTROLLER_NAME}</strong>
                    <br />
                    CIF / NIF: {cifDisplay}
                    <br />
                    Dirección: {PRIVACY_CONTROLLER_ADDRESS}
                    <br />
                    Email privacidad:{' '}
                    <span className="font-mono text-[#33C1FF]">{PRIVACY_CONTROLLER_EMAIL}</span>
                  </div>
                </div>

                <div className="p-3.5 bg-[#0A101B] grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4 font-bold text-white">Finalidades principales</div>
                  <div className="sm:col-span-8 text-slate-300 space-y-1">
                    <p>
                      <strong>1. Gestión de socio y contrato:</strong> alta, cobro de membresías y
                      taquillas, emisión de tickets/facturas, control de acceso mediante{' '}
                      <strong className="text-white">código QR personal (sin datos biométricos)</strong>,
                      reserva de clases y rutinas con tu Coach.
                    </p>
                    <p>
                      <strong>2. Consentimientos voluntarios y separados:</strong> fotografía de perfil
                      para verificación interna en recepción/torno (puedes usar el Avatar Toro en su
                      lugar), aparición en redes sociales/web del club y envío de promociones.
                    </p>
                  </div>
                </div>

                <div className="p-3.5 bg-[#080C14] grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4 font-bold text-white">Legitimación (Base legal)</div>
                  <div className="sm:col-span-8 text-slate-300">
                    • <strong>Ejecución del contrato de socio</strong> (Art. 6.1.b RGPD).
                    <br />
                    • <strong>Obligación legal fiscal y contable</strong> para facturas y cobros (Art. 6.1.c RGPD).
                    <br />• <strong>Consentimiento expreso, específico y revocable</strong> (Art. 6.1.a RGPD y Ley Orgánica 1/1982) para foto de perfil real, redes sociales y promociones.
                  </div>
                </div>

                <div className="p-3.5 bg-[#0A101B] grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4 font-bold text-white">Destinatarios y encargados</div>
                  <div className="sm:col-span-8 text-slate-300">
                    Tus datos <strong>no se venden ni se ceden a terceros</strong> salvo obligación legal
                    (Agencia Tributaria, entidades bancarias). La App emplea servicios cloud de{' '}
                    <strong>Google Firebase / Google Cloud</strong> con cifrado en tránsito (TLS) y en
                    reposo, acceso aislado por usuario y garantías RGPD / Cláusulas Contractuales Tipo UE.
                  </div>
                </div>

                <div className="p-3.5 bg-[#080C14] grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4 font-bold text-white">Plazos de conservación</div>
                  <div className="sm:col-span-8 text-slate-300">
                    Mientras seas socio activo. Si solicitas baja o supresión, eliminamos tu foto y datos
                    operativos de inmediato; las facturas y registros contables se conservan{' '}
                    <strong>bloqueados entre 4 y 6 años</strong> únicamente por imperativo legal fiscal y
                    mercantil (Ley General Tributaria y Art. 30 Código de Comercio).
                  </div>
                </div>

                <div className="p-3.5 bg-[#0A101B] grid grid-cols-1 sm:grid-cols-12 gap-2">
                  <div className="sm:col-span-4 font-bold text-white">Tus derechos y AEPD</div>
                  <div className="sm:col-span-8 text-slate-300">
                    Puedes ejercer <strong>Acceso, Rectificación, Supresión, Oposición, Portabilidad y Limitación</strong>{' '}
                    en 1 clic desde <strong className="text-white">Perfil → Privacidad y RGPD</strong> o
                    escribiendo a <span className="font-mono text-[#33C1FF]">{PRIVACY_CONTROLLER_EMAIL}</span>.
                    También puedes reclamar ante la Agencia Española de Protección de Datos:{' '}
                    <a
                      href={AEPD_WEBSITE_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-amber-300 hover:underline inline-flex items-center gap-1"
                    >
                      www.aepd.es <ExternalLink className="w-3 h-3" />
                    </a>
                    .
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'completa' && (
            <div className="space-y-4 text-xs sm:text-[13px]">
              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">1. Principio de minimización y sin biometría</h3>
                <p>
                  {PRIVACY_CONTROLLER_NAME} aplica estrictamente el principio de minimización de datos
                  (Art. 5.1.c RGPD). El control de acceso al gimnasio se realiza mediante{' '}
                  <strong>pase QR personal no biométrico</strong>: nunca recogemos huella dactilar,
                  escaneo facial biométrico ni datos de categoría especial de salud sin base legal
                  específica.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">2. Medidas técnicas y organizativas de seguridad (Art. 32 RGPD)</h3>
                <ul className="list-disc pl-5 space-y-1">
                  <li>
                    <strong>Aislamiento estricto por usuario:</strong> cada socio solo puede consultar su
                    propia ficha, sus entrenamientos, sus pagos y sus facturas. Ningún socio puede ver el
                    teléfono, email, pagos ni fotografía privada de otros socios.
                  </li>
                  <li>
                    <strong>Separación de datos de contacto (PII):</strong> el correo electrónico y el
                    teléfono se almacenan en subcolecciones aisladas accesibles exclusivamente por el
                    propio socio autenticado y el personal autorizado de Dirección.
                  </li>
                  <li>
                    <strong>Autenticación verificada y cifrado:</strong> inicio de sesión verificado con
                    Google, comunicaciones cifradas mediante HTTPS/TLS y reglas de servidor verificadas
                    que validan el esquema y bloquean cualquier acceso no autorizado por defecto.
                  </li>
                  <li>
                    <strong>Trazabilidad de consentimientos:</strong> registramos fecha, hora y versión de
                    la política aceptada para demostrar el cumplimiento proactivo (Art. 5.2 RGPD).
                  </li>
                </ul>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">3. Menores de edad (Art. 7 LOPDGDD)</h3>
                <p>
                  En España, los mayores de <strong>14 años</strong> pueden prestar consentimiento propio
                  para el uso de la App. Para menores de 14 años es imprescindible la autorización expresa
                  y firmada del padre, madre o tutor legal en recepción.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">4. Almacenamiento local y App instalable (LSSI-CE)</h3>
                <p>
                  Esta aplicación utiliza exclusivamente almacenamiento técnico local imprescindible
                  (sesión de usuario, caché PWA y preferencias de entrenamiento) para funcionar con
                  rapidez y soporte offline. <strong>No utilizamos cookies publicitarias ni rastreadores de terceros</strong>.
                </p>
              </section>

              <section className="space-y-1.5">
                <h3 className="text-sm font-bold text-white">5. Brechas de seguridad (Art. 33-34 RGPD)</h3>
                <p>
                  Ante cualquier incidente que pudiera comprometer datos personales, Dirección activará
                  el protocolo de contención y notificará a la AEPD en un plazo máximo de 72 horas y a
                  los socios afectados cuando exista riesgo para sus derechos y libertades.
                </p>
              </section>
            </div>
          )}

          {activeTab === 'imagen' && (
            <div className="space-y-4 text-xs sm:text-[13px]">
              <div className="rounded-xl bg-amber-950/35 border border-amber-400/40 p-3.5 text-amber-100">
                <strong className="text-amber-300">Protección reforzada de tu imagen (LO 1/1982 y AEPD):</strong>{' '}
                Tu fotografía es un dato personal protegido. Nunca condicionamos tu inscripción al club a
                que subas una foto real ni a que aparezcas en redes sociales.
              </div>

              <div className="space-y-3">
                <div className="rounded-xl bg-[#080C14] border border-white/10 p-3.5 space-y-1">
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-[#33C1FF]" />
                    Foto de perfil interna (100% opcional)
                  </h3>
                  <p>
                    Sirve únicamente para que el personal de recepción y tu Coach te identifiquen en el
                    acceso y en el seguimiento deportivo. Si prefieres no subir foto real, puedes usar el{' '}
                    <strong className="text-white">Avatar Oficial Toro</strong> en cualquier momento, o
                    borrar tu foto en 1 clic desde <strong className="text-white">Perfil → Privacidad y RGPD</strong>.
                  </p>
                </div>

                <div className="rounded-xl bg-[#080C14] border border-white/10 p-3.5 space-y-1">
                  <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-amber-300" />
                    Publicación en Redes Sociales, Reels o Web (Consentimiento separado)
                  </h3>
                  <p>
                    Publicar fotos o vídeos en Instagram, TikTok, web o cartelería requiere una casilla
                    independiente y voluntaria. Si NO la marcas (o si la desactivas más adelante), tu ficha
                    de Coach y Dirección mostrará automáticamente la alerta{' '}
                    <strong className="text-rose-300">«NO GRABAR · Sin cesión RRSS»</strong> para que el
                    equipo respete tu decisión en todo momento.
                  </p>
                </div>

                <div className="rounded-xl bg-[#080C14] border border-white/10 p-3.5 space-y-1">
                  <h3 className="text-sm font-bold text-white">Revocación inmediata</h3>
                  <p>
                    Conforme al Art. 7.3 del RGPD, retirar tu consentimiento es tan fácil como darlo. Al
                    desactivar la casilla en tu perfil, el cambio se sincroniza al instante con la nube y
                    el club dejará de utilizar tu imagen en nuevas publicaciones (y retirará las previas si
                    lo solicitas).
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'derechos' && (
            <div className="space-y-4 text-xs sm:text-[13px]">
              <p>
                Como titular de tus datos personales, tienes derecho a ejercer gratuitamente cualquiera de
                los derechos <strong>ARCO-POL</strong> en cualquier momento. El club responderá en un
                plazo máximo legal de <strong>1 mes</strong> (Art. 12.3 RGPD):
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  {
                    title: 'Acceso (Art. 15)',
                    text: 'Conocer qué datos tuyos tratamos y descargar una copia completa desde tu App.',
                  },
                  {
                    title: 'Rectificación (Art. 16)',
                    text: 'Corregir cualquier dato personal inexacto o desactualizado en tu ficha.',
                  },
                  {
                    title: 'Supresión / Olvido (Art. 17)',
                    text: 'Eliminar tu foto al instante o solicitar la baja y borrado total de tus datos (salvo bloqueo fiscal de facturas).',
                  },
                  {
                    title: 'Oposición (Art. 21)',
                    text: 'Oponerte al uso de tu imagen en redes sociales o al envío de promociones.',
                  },
                  {
                    title: 'Portabilidad (Art. 20)',
                    text: 'Descargar tus datos, entrenamientos y pagos en formato JSON estructurado.',
                  },
                  {
                    title: 'Limitación (Art. 18)',
                    text: 'Solicitar que suspendamos temporalmente el tratamiento mientras verificamos una incidencia.',
                  },
                ].map((item) => (
                  <div
                    key={item.title}
                    className="rounded-xl bg-[#080C14] border border-white/10 p-3 space-y-1"
                  >
                    <p className="font-bold text-white">{item.title}</p>
                    <p className="text-slate-400 text-xs">{item.text}</p>
                  </div>
                ))}
              </div>

              <div className="rounded-xl bg-[#080C14] border border-[#00A8FF]/35 p-3.5 space-y-1">
                <p className="font-bold text-white">Canales de ejercicio de derechos</p>
                <p className="text-xs text-slate-300">
                  1) Directamente en la App: <strong>Mi Perfil → Privacidad y RGPD</strong>.
                  <br />
                  2) Por correo electrónico:{' '}
                  <strong className="font-mono text-[#33C1FF]">{PRIVACY_CONTROLLER_EMAIL}</strong>.
                  <br />
                  3) Presencialmente en recepción de {PRIVACY_CONTROLLER_NAME} ({PRIVACY_CONTROLLER_ADDRESS}).
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <footer className="px-5 py-3.5 bg-[#070B12] border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
          <span className="text-[11px] text-slate-400">
            Cumplimiento RGPD UE 2016/679 · LOPDGDD LO 3/2018 · LO 1/1982
          </span>
          <button
            type="button"
            onClick={onClose}
            className="min-h-[38px] px-4 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-black cursor-pointer"
          >
            Entendido
          </button>
        </footer>
      </div>
    </div>
  );
};
