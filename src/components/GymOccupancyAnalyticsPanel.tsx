import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowUpRight,
  Clock,
  Flame,
  LogOut,
  ShieldAlert,
  ShieldCheck,
  Users,
} from 'lucide-react';
import type { LiveAccessLog } from '../services/liveGymService';
import {
  DEFAULT_GYM_MAX_CAPACITY,
  computeHourlyTrafficAnalysis,
  computeLiveOccupancy,
  type InsideMemberPresence,
} from '../utils/gymOccupancyAnalytics';

interface GymOccupancyAnalyticsPanelProps {
  liveAccessLogs: LiveAccessLog[];
  onManualMemberExit?: (member: InsideMemberPresence) => Promise<void> | void;
}

export const GymOccupancyAnalyticsPanel: React.FC<GymOccupancyAnalyticsPanelProps> = ({
  liveAccessLogs,
  onManualMemberExit,
}) => {
  const [maxCapacity, setMaxCapacity] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('fd_gym_max_capacity_v1'));
      return Number.isFinite(saved) && saved >= 10 && saved <= 1000
        ? Math.round(saved)
        : DEFAULT_GYM_MAX_CAPACITY;
    } catch {
      return DEFAULT_GYM_MAX_CAPACITY;
    }
  });
  const [trafficRange, setTrafficRange] = useState<'hoy' | '7d' | '30d'>('7d');
  const [logFilter, setLogFilter] = useState<'todos' | 'entrada' | 'salida' | 'bloqueado'>('todos');
  const [exitingKey, setExitingKey] = useState<string | null>(null);

  const occupancy = useMemo(
    () => computeLiveOccupancy(liveAccessLogs, { maxCapacity }),
    [liveAccessLogs, maxCapacity]
  );

  const hourlyTraffic = useMemo(
    () => computeHourlyTrafficAnalysis(liveAccessLogs, { range: trafficRange }),
    [liveAccessLogs, trafficRange]
  );

  const maxHourlyCount = useMemo(
    () => Math.max(1, ...hourlyTraffic.buckets.map((b) => b.entriesCount)),
    [hourlyTraffic.buckets]
  );

  const filteredLogs = useMemo(() => {
    return liveAccessLogs.filter((log) => {
      if (logFilter === 'todos') return true;
      if (logFilter === 'bloqueado') return !log.allowed;
      if (logFilter === 'salida') return log.allowed && log.direction === 'salida';
      return log.allowed && log.direction !== 'salida';
    });
  }, [liveAccessLogs, logFilter]);

  const handleCapacityChange = (raw: string) => {
    const parsed = parseInt(raw.replace(/[^0-9]/g, ''), 10);
    if (!Number.isFinite(parsed)) return;
    const clamped = Math.max(10, Math.min(1000, parsed));
    setMaxCapacity(clamped);
    try {
      localStorage.setItem('fd_gym_max_capacity_v1', String(clamped));
    } catch {
      // ignore storage errors
    }
  };

  const handleManualExitClick = async (member: InsideMemberPresence) => {
    if (!onManualMemberExit || exitingKey) return;
    setExitingKey(member.key);
    try {
      await onManualMemberExit(member);
    } finally {
      setExitingKey(null);
    }
  };

  const levelStyles =
    occupancy.level === 'critico'
      ? {
          badge: 'bg-rose-500/20 border-rose-400/50 text-rose-200',
          bar: 'bg-rose-500',
          label: 'AFORO CRÍTICO · REFORZAR PERSONAL',
        }
      : occupancy.level === 'alto'
        ? {
            badge: 'bg-amber-500/20 border-amber-400/50 text-amber-200',
            bar: 'bg-amber-400',
            label: 'AFLUENCIA ALTA · TURNO COMPLETO',
          }
        : occupancy.level === 'medio'
          ? {
              badge: 'bg-[#00A8FF]/20 border-[#00A8FF]/50 text-[#6DD2FF]',
              bar: 'bg-[#00A8FF]',
              label: 'AFORO MODERADO',
            }
          : {
              badge: 'bg-emerald-500/20 border-emerald-400/50 text-emerald-200',
              bar: 'bg-emerald-400',
              label: 'AFORO TRANQUILO',
            };

  return (
    <div className="space-y-6">
      {/* 1. AFORO EN DIRECTO EN ESTE MOMENTO */}
      <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/30 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#33C1FF]">
                <Users className="w-4 h-4" />
                Aforo en Directo Ahora Mismo
              </span>
              <span
                className={`px-2.5 py-0.5 rounded-lg border text-[10px] font-black tracking-wide ${levelStyles.badge}`}
              >
                {levelStyles.label}
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Calculado al instante con entradas menos salidas del torno / lector Tera (sesiones sin
              salida caducan a las 4 h automáticamente).
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs">
            <label htmlFor="gym-max-cap" className="text-slate-400 whitespace-nowrap">
              Aforo máx.:
            </label>
            <input
              id="gym-max-cap"
              type="text"
              inputMode="numeric"
              value={String(maxCapacity)}
              onChange={(e) => handleCapacityChange(e.target.value)}
              className="w-16 min-h-[34px] rounded-lg bg-[#06080D] border border-white/15 px-2 text-center font-mono font-bold text-white"
            />
          </div>
        </div>

        {/* Big KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-2xl bg-[#060910] border border-[#00A8FF]/35 p-4">
            <p className="text-[11px] uppercase tracking-wider text-slate-400 font-bold">
              Dentro ahora
            </p>
            <div className="mt-1 flex items-baseline gap-2">
              <span className="text-4xl font-black font-mono text-white">
                {occupancy.currentCount}
              </span>
              <span className="text-xs font-mono text-slate-400">
                / {occupancy.maxCapacity} ({occupancy.occupancyPct}%)
              </span>
            </div>
            <div className="mt-2.5 h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all duration-300 ${levelStyles.bar}`}
                style={{ width: `${Math.max(occupancy.currentCount > 0 ? 4 : 0, occupancy.occupancyPct)}%` }}
              />
            </div>
          </div>

          <div className="rounded-2xl bg-[#060910] border border-emerald-500/30 p-4">
            <p className="text-[11px] uppercase tracking-wider text-emerald-300 font-bold flex items-center gap-1">
              <ArrowDownLeft className="w-3.5 h-3.5" />
              Entradas hoy
            </p>
            <p className="mt-1 text-3xl font-black font-mono text-white">
              {occupancy.todayEntriesCount}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Accesos válidos hoy</p>
          </div>

          <div className="rounded-2xl bg-[#060910] border border-sky-500/30 p-4">
            <p className="text-[11px] uppercase tracking-wider text-sky-300 font-bold flex items-center gap-1">
              <ArrowUpRight className="w-3.5 h-3.5" />
              Salidas hoy
            </p>
            <p className="mt-1 text-3xl font-black font-mono text-white">
              {occupancy.todayExitsCount}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Salidas registradas hoy</p>
          </div>

          <div className="rounded-2xl bg-[#060910] border border-rose-500/30 p-4">
            <p className="text-[11px] uppercase tracking-wider text-rose-300 font-bold flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5" />
              Bloqueados hoy
            </p>
            <p className="mt-1 text-3xl font-black font-mono text-white">
              {occupancy.todayDeniedCount}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">Cuota pendiente o admisión</p>
          </div>
        </div>

        {/* Currently Inside List */}
        <div className="rounded-xl bg-[#060910] border border-white/10 p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-white">
              Socios dentro de la sala ahora mismo ({occupancy.currentlyInside.length})
            </h4>
            <span className="text-[11px] text-slate-400">
              Al volver a pasar su QR salen automáticamente
            </span>
          </div>

          {occupancy.currentlyInside.length === 0 ? (
            <p className="text-xs text-slate-400 py-2">
              No hay socios activos dentro ahora mismo. Pasa un QR con el lector Tera para registrar
              una entrada.
            </p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-60 overflow-y-auto">
              {occupancy.currentlyInside.map((person) => (
                <div
                  key={person.key}
                  className="rounded-xl bg-[#0D121B] border border-emerald-500/25 px-3 py-2.5 flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-bold text-white truncate">{person.memberName}</p>
                    <p className="text-[11px] text-slate-400 font-mono truncate">
                      {person.memberCode} · Entró {person.enteredAtLabel} ({person.minutesInside} min)
                    </p>
                  </div>
                  {onManualMemberExit && (
                    <button
                      type="button"
                      disabled={exitingKey === person.key}
                      onClick={() => void handleManualExitClick(person)}
                      title="Registrar salida manual"
                      className="min-h-[32px] px-2.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/40 text-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer shrink-0 disabled:opacity-50"
                    >
                      <LogOut className="w-3 h-3" />
                      Salir
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 2. HORAS CRÍTICAS PARA REFORZAR PERSONAL */}
      <div className="rounded-2xl bg-[#0D121B] border border-amber-400/30 p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <Flame className="w-5 h-5 text-amber-400" />
              Horas Críticas y Planificación de Personal
            </h3>
            <p className="text-xs text-slate-400">
              Franjas horarias con mayor volumen de entradas para saber exactamente cuándo reforzar
              recepción y sala con más empleados.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-[#060910] border border-white/10 p-1">
            {(
              [
                { id: 'hoy', label: 'Hoy' },
                { id: '7d', label: '7 días' },
                { id: '30d', label: '30 días' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTrafficRange(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  trafficRange === opt.id
                    ? 'bg-amber-400 text-[#04070D]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Top 3 Critical Hours Staffing Cards */}
        {hourlyTraffic.topCriticalHours.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            {hourlyTraffic.topCriticalHours.map((slot, idx) => (
              <div
                key={slot.hour}
                className={`rounded-xl border p-3.5 space-y-1 ${
                  idx === 0
                    ? 'bg-rose-950/35 border-rose-500/45'
                    : 'bg-amber-950/30 border-amber-400/40'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-white flex items-center gap-1.5">
                    <AlertTriangle
                      className={`w-3.5 h-3.5 ${idx === 0 ? 'text-rose-400' : 'text-amber-400'}`}
                    />
                    #{idx + 1} Franja Crítica · {slot.label} – {String(slot.hour + 1).padStart(2, '0')}:00
                  </span>
                  <span className="text-xs font-mono font-black text-white">
                    {slot.entriesCount} {slot.entriesCount === 1 ? 'entrada' : 'entradas'}
                  </span>
                </div>
                <p className="text-[11px] text-slate-300">
                  {trafficRange !== 'hoy' && hourlyTraffic.activeDaysCount > 1
                    ? `Media ${slot.avgEntriesPerDay}/día · `
                    : ''}
                  {slot.staffingTip}
                </p>
              </div>
            ))}
          </div>
        ) : (
          <div className="rounded-xl bg-[#060910] border border-white/10 p-4 text-xs text-slate-400 flex items-center gap-2">
            <Clock className="w-4 h-4 text-slate-500 shrink-0" />
            Aún no hay entradas en este rango ({trafficRange === 'hoy' ? 'hoy' : trafficRange}). En
            cuanto empieces a pasar socios por el lector Tera verás aquí las horas críticas exactas.
          </div>
        )}

        {/* Hourly Bar Chart 06:00 - 23:00 */}
        <div className="rounded-xl bg-[#060910] border border-white/10 p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <span className="font-bold text-slate-300">
              Distribución horaria de entradas (06:00 a 23:00)
            </span>
            <div className="flex items-center gap-3 text-slate-400">
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 inline-block" /> Crítica (+personal)
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" /> Alta
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-sm bg-[#00A8FF] inline-block" /> Normal
              </span>
            </div>
          </div>

          <div className="grid grid-cols-9 sm:grid-cols-[repeat(18,minmax(0,1fr))] gap-1.5 items-end pt-4 min-h-[150px]">
            {hourlyTraffic.buckets.map((bucket) => {
              const heightPct =
                bucket.entriesCount > 0
                  ? Math.max(12, Math.round((bucket.entriesCount / maxHourlyCount) * 100))
                  : 4;
              const barColor =
                bucket.severity === 'critica'
                  ? 'bg-rose-500'
                  : bucket.severity === 'alta'
                    ? 'bg-amber-400'
                    : bucket.severity === 'normal'
                      ? 'bg-[#00A8FF]'
                      : 'bg-white/10';
              return (
                <div
                  key={bucket.hour}
                  title={`${bucket.label}: ${bucket.entriesCount} entradas · ${bucket.exitsCount} salidas · ${bucket.staffingTip}`}
                  className="flex flex-col items-center gap-1.5"
                >
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      bucket.entriesCount > 0 ? 'text-white' : 'text-slate-600'
                    }`}
                  >
                    {bucket.entriesCount > 0 ? bucket.entriesCount : ''}
                  </span>
                  <div className="w-full h-24 flex items-end justify-center">
                    <div
                      className={`w-full max-w-[22px] rounded-t-md transition-all ${barColor}`}
                      style={{ height: `${heightPct}%` }}
                    />
                  </div>
                  <span className="text-[10px] font-mono text-slate-400">
                    {String(bucket.hour).padStart(2, '0')}h
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. REGISTRO DEL TORNO EN DIRECTO (ENTRADAS, SALIDAS Y BLOQUEADOS) */}
      <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Registro del Torno en Directo
            </h3>
            <p className="text-xs text-slate-400">
              Últimas entradas, salidas y bloqueos validados con el lector Tera o móvil lector
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'todos', label: `Todos (${liveAccessLogs.length})` },
                { id: 'entrada', label: 'Entradas' },
                { id: 'salida', label: 'Salidas' },
                { id: 'bloqueado', label: 'Bloqueados' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setLogFilter(f.id)}
                className={`min-h-[32px] px-2.5 rounded-lg text-[11px] font-bold cursor-pointer border ${
                  logFilter === f.id
                    ? 'bg-[#00A8FF]/20 border-[#00A8FF]/60 text-[#6DD2FF]'
                    : 'bg-[#060910] border-white/10 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {filteredLogs.length === 0 ? (
          <p className="text-xs text-slate-400 py-4 border-t border-white/8">
            No hay registros en esta vista todavía. Pasa un QR con el lector Tera (o usa la barra
            superior de prueba) y aparecerá aquí al instante.
          </p>
        ) : (
          <div className="divide-y divide-white/8 border-t border-white/8 max-h-96 overflow-y-auto">
            {filteredLogs.slice(0, 60).map((log) => {
              const isExit = log.allowed && log.direction === 'salida';
              return (
                <div
                  key={log.id}
                  className="py-3 flex items-center justify-between gap-3 text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    {!log.allowed ? (
                      <ShieldAlert className="w-4 h-4 text-rose-400 shrink-0" />
                    ) : isExit ? (
                      <ArrowUpRight className="w-4 h-4 text-sky-400 shrink-0" />
                    ) : (
                      <ArrowDownLeft className="w-4 h-4 text-emerald-400 shrink-0" />
                    )}
                    <div className="min-w-0">
                      <p className="font-semibold text-white truncate">
                        {log.memberName}{' '}
                        <span className="font-mono text-slate-400">· {log.memberCode}</span>
                      </p>
                      <p className="text-[11px] text-slate-400 truncate">
                        {log.reason} · {log.scannerLabel}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`inline-block px-2 py-0.5 rounded-md text-[10px] font-black tracking-wide ${
                        !log.allowed
                          ? 'bg-rose-500/20 text-rose-300'
                          : isExit
                            ? 'bg-sky-500/20 text-sky-300'
                            : 'bg-emerald-500/20 text-emerald-300'
                      }`}
                    >
                      {!log.allowed ? 'BLOQUEADO' : isExit ? 'SALIDA' : 'ENTRADA'}
                    </span>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">
                      {log.createdAtLabel}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
