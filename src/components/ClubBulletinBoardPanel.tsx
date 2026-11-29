import React, { useRef, useState } from 'react';
import {
  CheckCircle2,
  Edit3,
  Eye,
  EyeOff,
  Film,
  Image as ImageIcon,
  Megaphone,
  MessageSquareHeart,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type {
  ClubAnnouncement,
  ClubAnnouncementCategory,
  ClubAnnouncementMediaType,
  MemberSuggestion,
} from '../types/gym';

interface ClubBulletinBoardPanelProps {
  announcements: ClubAnnouncement[];
  suggestions: MemberSuggestion[];
  staffAuthorName: string;
  accentTheme?: 'gold' | 'blue';
  onCreateAnnouncement: (payload: {
    category: ClubAnnouncementCategory;
    title: string;
    body: string;
    djName?: string;
    djStyle?: string;
    mediaType?: ClubAnnouncementMediaType;
    mediaUrl?: string;
    scheduleLabel: string;
  }) => Promise<void> | void;
  onUpdateAnnouncement: (
    announcementId: string,
    updates: Partial<ClubAnnouncement>
  ) => Promise<void> | void;
  onDeleteAnnouncement: (announcementId: string) => Promise<void> | void;
  onReplySuggestion: (suggestionId: string, replyText: string, repliedByName: string) => Promise<void> | void;
}

const CATEGORY_OPTIONS: Array<{ value: ClubAnnouncementCategory; label: string }> = [
  { value: 'evento', label: 'Evento / Cartel' },
  { value: 'clases', label: 'Clases Dirigidas' },
  { value: 'dj', label: 'DJ / Música Fin de Semana' },
  { value: 'horario', label: 'Horario Especial' },
  { value: 'aviso', label: 'Aviso General' },
];

async function compressPosterImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxSide = 780;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la imagen.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.78);
        resolve(dataUrl);
      };
      img.onerror = () => reject(new Error('Formato de imagen no soportado.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export const ClubBulletinBoardPanel: React.FC<ClubBulletinBoardPanelProps> = ({
  announcements,
  suggestions,
  staffAuthorName,
  accentTheme = 'gold',
  onCreateAnnouncement,
  onUpdateAnnouncement,
  onDeleteAnnouncement,
  onReplySuggestion,
}) => {
  const isGold = accentTheme === 'gold';
  const accentText = isGold ? 'text-amber-300' : 'text-[#33C1FF]';
  const accentBtn = isGold
    ? 'bg-amber-400 hover:bg-amber-300 text-[#04070D]'
    : 'bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D]';
  const accentBorder = isGold ? 'border-amber-400/40' : 'border-[#00A8FF]/40';

  const [editingId, setEditingId] = useState<string | null>(null);
  const [category, setCategory] = useState<ClubAnnouncementCategory>('evento');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [scheduleLabel, setScheduleLabel] = useState('Este fin de semana · FitnessDreams');
  const [djName, setDjName] = useState('');
  const [djStyle, setDjStyle] = useState('');
  const [mediaType, setMediaType] = useState<ClubAnnouncementMediaType>('none');
  const [mediaUrl, setMediaUrl] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);

  const [suggestionFilter, setSuggestionFilter] = useState<'todas' | 'pendientes' | 'respondidas'>('todas');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyingId, setReplyingId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetForm = () => {
    setEditingId(null);
    setCategory('evento');
    setTitle('');
    setBody('');
    setScheduleLabel('Este fin de semana · FitnessDreams');
    setDjName('');
    setDjStyle('');
    setMediaType('none');
    setMediaUrl('');
  };

  const handleStartEdit = (ann: ClubAnnouncement) => {
    setEditingId(ann.id);
    setCategory(ann.category);
    setTitle(ann.title);
    setBody(ann.body);
    setScheduleLabel(ann.scheduleLabel);
    setDjName(ann.djName ?? '');
    setDjStyle(ann.djStyle ?? '');
    setMediaType(ann.mediaType ?? (ann.mediaUrl ? 'image' : 'none'));
    setMediaUrl(ann.mediaUrl ?? '');
    setFeedback(null);
  };

  const handlePosterUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const compressed = await compressPosterImageToDataUrl(file);
      setMediaType('image');
      setMediaUrl(compressed);
      setFeedback('Cartel cargado y optimizado para el tablón de socios.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'Error cargando la imagen.');
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSubmitAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) return;
    setSubmitting(true);
    setFeedback(null);
    try {
      const cleanMediaUrl = mediaType === 'none' ? '' : mediaUrl.trim();
      if (editingId) {
        await onUpdateAnnouncement(editingId, {
          category,
          title: title.trim(),
          body: body.trim(),
          scheduleLabel: scheduleLabel.trim() || 'Esta semana',
          djName: category === 'dj' ? djName.trim() : '',
          djStyle: category === 'dj' ? djStyle.trim() : '',
          mediaType: cleanMediaUrl ? mediaType : 'none',
          mediaUrl: cleanMediaUrl,
        });
        setFeedback('Anuncio actualizado al instante en la App de los socios.');
      } else {
        await onCreateAnnouncement({
          category,
          title: title.trim(),
          body: body.trim(),
          scheduleLabel: scheduleLabel.trim() || 'Esta semana',
          djName: category === 'dj' ? djName.trim() : undefined,
          djStyle: category === 'dj' ? djStyle.trim() : undefined,
          mediaType: cleanMediaUrl ? mediaType : 'none',
          mediaUrl: cleanMediaUrl || undefined,
        });
        setFeedback('Publicado en el Tablón Digital de todos los socios.');
      }
      resetForm();
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo guardar el anuncio.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (suggestionId: string) => {
    const text = (replyDrafts[suggestionId] ?? '').trim();
    if (!text) return;
    setReplyingId(suggestionId);
    try {
      await onReplySuggestion(suggestionId, text, staffAuthorName);
      setReplyDrafts((prev) => ({ ...prev, [suggestionId]: '' }));
      setFeedback('Respuesta enviada al socio y marcada como respondida.');
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : 'No se pudo responder la sugerencia.');
    } finally {
      setReplyingId(null);
    }
  };

  const filteredSuggestions = suggestions.filter((s) => {
    if (suggestionFilter === 'pendientes') return s.status !== 'respondida';
    if (suggestionFilter === 'respondidas') return s.status === 'respondida';
    return true;
  });

  const pendingSuggestionsCount = suggestions.filter((s) => s.status !== 'respondida').length;

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role="status"
          className="rounded-xl bg-emerald-500/12 border border-emerald-400/40 px-4 py-2.5 text-xs text-emerald-100 flex items-center justify-between gap-2"
        >
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            {feedback}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            className="text-emerald-200 hover:text-white cursor-pointer"
            aria-label="Cerrar notificación del tablón"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* Left: Create / Edit Bulletin Announcement with Poster / Video */}
        <section className={`xl:col-span-5 rounded-2xl bg-[#0D121B] border ${accentBorder} p-5 space-y-4`}>
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className={`text-xs font-bold ${accentText}`}>Tablón Digital · Visible en App Socio</p>
              <h2 className="text-xl font-bold text-white flex items-center gap-2 mt-0.5">
                <Megaphone className={`w-5 h-5 ${accentText}`} />
                {editingId ? 'Editar anuncio publicado' : 'Publicar anuncio, cartel o vídeo'}
              </h2>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="text-xs text-slate-400 hover:text-white underline cursor-pointer"
              >
                Cancelar edición
              </button>
            )}
          </div>

          <form onSubmit={(e) => void handleSubmitAnnouncement(e)} className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Categoría
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ClubAnnouncementCategory)}
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                >
                  {CATEGORY_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                  Fecha / Horario
                </label>
                <input
                  type="text"
                  value={scheduleLabel}
                  onChange={(e) => setScheduleLabel(e.target.value)}
                  placeholder="Ej. Sáb 18:00 · Sala Principal"
                  className="w-full min-h-[40px] px-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Titular del anuncio *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ej. Masterclass Toro Boxeo + DJ en directo"
                className="w-full min-h-[40px] px-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>

            {category === 'dj' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Nombre DJ
                  </label>
                  <input
                    type="text"
                    value={djName}
                    onChange={(e) => setDjName(e.target.value)}
                    placeholder="Ej. DJ Marco BND"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                    Estilo musical
                  </label>
                  <input
                    type="text"
                    value={djStyle}
                    onChange={(e) => setDjStyle(e.target.value)}
                    placeholder="Ej. Afro House & Tech House"
                    className="w-full min-h-[40px] px-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="text-[11px] font-semibold text-slate-300 block mb-1">
                Descripción / Detalles *
              </label>
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Explica horarios, novedades de clases, música o detalles del evento..."
                className="w-full px-3 py-2.5 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400 resize-none"
              />
            </div>

            {/* Poster Image or Video Attachment */}
            <div className="rounded-xl bg-[#06080D] border border-white/10 p-3.5 space-y-3">
              <p className="text-[11px] font-bold text-slate-200">
                Adjuntar cartel de evento o vídeo (opcional)
              </p>
              <div className="grid grid-cols-3 gap-1.5">
                <button
                  type="button"
                  onClick={() => {
                    setMediaType('none');
                    setMediaUrl('');
                  }}
                  className={`min-h-[34px] rounded-lg text-[11px] font-semibold cursor-pointer border ${
                    mediaType === 'none'
                      ? 'bg-white/15 border-white/30 text-white'
                      : 'bg-[#0D121B] border-white/10 text-slate-400'
                  }`}
                >
                  Sin adjunto
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType('image')}
                  className={`min-h-[34px] rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer border ${
                    mediaType === 'image'
                      ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                      : 'bg-[#0D121B] border-white/10 text-slate-400'
                  }`}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  Cartel / Foto
                </button>
                <button
                  type="button"
                  onClick={() => setMediaType('video')}
                  className={`min-h-[34px] rounded-lg text-[11px] font-semibold flex items-center justify-center gap-1 cursor-pointer border ${
                    mediaType === 'video'
                      ? 'bg-amber-400/20 border-amber-400/50 text-amber-200'
                      : 'bg-[#0D121B] border-white/10 text-slate-400'
                  }`}
                >
                  <Film className="w-3.5 h-3.5" />
                  Vídeo (URL)
                </button>
              </div>

              {mediaType === 'image' && (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={(e) => void handlePosterUpload(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[36px] px-3 rounded-lg bg-white/10 hover:bg-white/18 text-[11px] font-semibold text-white flex items-center gap-1.5 cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5 text-amber-300" />
                      Subir cartel desde PC / móvil
                    </button>
                  </div>
                  <input
                    type="text"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="O pega enlace de imagen (https://...)"
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#0D121B] border border-white/12 text-xs text-white"
                  />
                  {mediaUrl && (
                    <img
                      src={mediaUrl}
                      alt="Vista previa del cartel"
                      className="w-full max-h-44 object-cover rounded-lg border border-white/15"
                    />
                  )}
                </div>
              )}

              {mediaType === 'video' && (
                <div className="space-y-1.5">
                  <input
                    type="url"
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="Enlace YouTube, Instagram Reel o MP4 (https://...)"
                    className="w-full min-h-[38px] px-3 rounded-lg bg-[#0D121B] border border-white/12 text-xs text-white"
                  />
                  <p className="text-[11px] text-slate-400">
                    Los socios verán un botón/reproductor directo para abrir el vídeo del evento.
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={submitting}
              className={`w-full min-h-[44px] px-4 rounded-xl text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors disabled:opacity-60 ${accentBtn}`}
            >
              <Send className="w-4 h-4" />
              {submitting
                ? 'Guardando...'
                : editingId
                  ? 'Guardar cambios en el Tablón'
                  : 'Publicar en el Tablón del Club'}
            </button>
          </form>
        </section>

        {/* Right: Published Announcements List (Edit / Hide / Delete) */}
        <section className="xl:col-span-7 rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-white">Anuncios Activos y Programados</h3>
              <p className="text-xs text-slate-400">
                Tanto Dirección como los Coaches (Javi y Joel) pueden editar, ocultar o eliminar avisos.
              </p>
            </div>
            <span className="text-xs font-mono text-slate-300">{announcements.length} anuncios</span>
          </div>

          <div className="space-y-3">
            {announcements.map((ann) => (
              <article
                key={ann.id}
                className={`rounded-xl border p-4 space-y-2.5 ${
                  ann.active
                    ? 'bg-[#06080D] border-white/12'
                    : 'bg-[#06080D]/60 border-white/6 opacity-65'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2 py-0.5 rounded bg-amber-400/15 text-amber-300 text-[10px] font-bold uppercase">
                        {ann.category}
                      </span>
                      <span className="text-[11px] text-slate-400">{ann.scheduleLabel}</span>
                      {!ann.active && (
                        <span className="px-2 py-0.5 rounded bg-white/10 text-slate-300 text-[10px] font-semibold">
                          Oculto
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white">{ann.title}</h4>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleStartEdit(ann)}
                      aria-label={`Editar anuncio ${ann.title}`}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" />
                      Editar
                    </button>
                    <button
                      type="button"
                      onClick={() => void onUpdateAnnouncement(ann.id, { active: !ann.active })}
                      aria-label={ann.active ? `Ocultar ${ann.title}` : `Mostrar ${ann.title}`}
                      className="min-h-[34px] px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs text-slate-200 flex items-center gap-1 cursor-pointer"
                    >
                      {ann.active ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {ann.active ? 'Ocultar' : 'Mostrar'}
                    </button>
                    <button
                      type="button"
                      onClick={() => void onDeleteAnnouncement(ann.id)}
                      aria-label={`Eliminar anuncio ${ann.title}`}
                      className="min-h-[34px] px-2.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/30 text-xs text-rose-200 flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-300 leading-relaxed">{ann.body}</p>

                {ann.mediaType === 'image' && ann.mediaUrl && (
                  <img
                    src={ann.mediaUrl}
                    alt={`Cartel ${ann.title}`}
                    className="w-full max-h-48 object-cover rounded-lg border border-white/10"
                  />
                )}
                {ann.mediaType === 'video' && ann.mediaUrl && (
                  <a
                    href={ann.mediaUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:underline"
                  >
                    <Film className="w-3.5 h-3.5" />
                    Ver vídeo adjunto del evento
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      </div>

      {/* Member Suggestions Box with Direct Staff Replies */}
      <section className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-bold text-white flex items-center gap-2">
              <MessageSquareHeart className={`w-5 h-5 ${accentText}`} />
              Buzón de Sugerencias de Socios
              {pendingSuggestionsCount > 0 && (
                <span className="px-2 py-0.5 rounded-md bg-amber-400 text-[#04070D] text-xs font-bold">
                  {pendingSuggestionsCount} por responder
                </span>
              )}
            </h3>
            <p className="text-xs text-slate-400 mt-0.5">
              Privado para Dirección y Coaches · Al responder, solo el socio autor recibe tu contestación en su app.
            </p>
          </div>

          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-[#06080D] border border-white/10">
            {(['todas', 'pendientes', 'respondidas'] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setSuggestionFilter(tab)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize cursor-pointer ${
                  suggestionFilter === tab
                    ? accentBtn
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {tab}
              </button>
            ))}
          </div>
        </div>

        {filteredSuggestions.length === 0 ? (
          <div className="rounded-xl bg-[#06080D] border border-white/8 p-6 text-center text-xs text-slate-400">
            No hay sugerencias en este filtro.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-3.5">
            {filteredSuggestions.map((sug) => (
              <article
                key={sug.id}
                className="rounded-xl bg-[#06080D] border border-white/12 p-4 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded bg-white/10 text-xs font-semibold text-white">
                      {sug.category}
                    </span>
                    <span className="text-xs text-slate-400">
                      {sug.anonymous ? 'Anónimo' : sug.authorAlias} · {sug.createdAtLabel}
                    </span>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded text-[11px] font-bold ${
                      sug.status === 'respondida'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-amber-400/20 text-amber-300'
                    }`}
                  >
                    {sug.status === 'respondida' ? 'Respondida' : 'Pendiente'}
                  </span>
                </div>

                <p className="text-sm text-slate-100 leading-relaxed">{sug.message}</p>

                {sug.adminReply && (
                  <div className="rounded-lg bg-emerald-500/10 border border-emerald-400/30 p-3 text-xs text-emerald-100 space-y-1">
                    <p className="font-bold text-emerald-300">
                      Respuesta de {sug.repliedByName || 'Dirección'} ({sug.repliedAtLabel || 'Hoy'}):
                    </p>
                    <p>{sug.adminReply}</p>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={replyDrafts[sug.id] ?? ''}
                    onChange={(e) =>
                      setReplyDrafts((prev) => ({ ...prev, [sug.id]: e.target.value }))
                    }
                    placeholder={
                      sug.adminReply
                        ? 'Actualizar respuesta al socio...'
                        : 'Escribir respuesta directa al socio...'
                    }
                    aria-label={`Responder sugerencia de ${sug.authorAlias}`}
                    className="flex-1 min-h-[38px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    disabled={replyingId === sug.id || !(replyDrafts[sug.id] ?? '').trim()}
                    onClick={() => void handleSendReply(sug.id)}
                    className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${accentBtn}`}
                  >
                    <Send className="w-3.5 h-3.5" />
                    Responder
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
