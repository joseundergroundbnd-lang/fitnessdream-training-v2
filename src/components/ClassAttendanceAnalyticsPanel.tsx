import React, { useMemo, useState } from 'react';
import { BarChart3, TrendingDown, TrendingUp, Users } from 'lucide-react';
import type { ClassDiscipline, GymClassSession } from '../types/gym';
import type { LiveClassBookingDoc } from '../services/liveGymService';
import {
  WEEK_DAYS_MON_FRI,
  computeClassAttendanceAnalytics,
  getDayLabelFromDate,
  type AttendanceChartPeriod,
} from '../utils/disciplineCoachLogic';

interface ClassAttendanceAnalyticsPanelProps {
  classes: GymClassSession[];
  liveBookings: LiveClassBookingDoc[];
  /** Lock to a single discipline in Coach apps, or leave undefined for Dirección (all disciplines selectable). */
  lockedDiscipline?: ClassDiscipline;
  accentTheme?: 'crimson' | 'blue';
  title?: string;
  subtitle?: string;
}

export const ClassAttendanceAnalyticsPanel: React.FC<
  ClassAttendanceAnalyticsPanelProps
> = ({
  classes,
  liveBookings,
  lockedDiscipline,
  accentTheme = 'crimson',
  title = 'Gráfica de Asistencia y Aforo',
  subtitle = 'Compara qué horarios y días tienen más y menos asistencia real.',
}) => {
  const [period, setPeriod] = useState<AttendanceChartPeriod>('dia');
  const [selectedDay, setSelectedDay] = useState<GymClassSession['day']>(() => {
    const today = getDayLabelFromDate(new Date());
    return today === 'Dom' || today === 'Sáb' ? 'Lun' : today;
  });
  const [disciplineFilter, setDisciplineFilter] = useState<ClassDiscipline | 'ALL'>(
    lockedDiscipline ?? 'ALL'
  );

  const effectiveDiscipline = lockedDiscipline ?? disciplineFilter;

  const analytics = useMemo(
    () =>
      computeClassAttendanceAnalytics({
        classes,
        liveBookings,
        period,
        discipline: effectiveDiscipline,
        selectedDay,
      }),
    [classes, liveBookings, period, effectiveDiscipline, selectedDay]
  );

  const maxBarValue = useMemo(() => {
    const maxBooked = analytics.bars.reduce((m, b) => Math.max(m, b.booked), 0);
    return Math.max(4, maxBooked);
  }, [analytics.bars]);

  const activePillClass =
    accentTheme === 'crimson'
      ? 'bg-red-600 text-white'
      : 'bg-[#00A8FF] text-[#04070D]';

  const defaultBarColor =
    accentTheme === 'crimson' ? 'bg-red-500/80' : 'bg-[#00A8FF]';

  return (
    <section
      aria-label={title}
      className="rounded-2xl bg-[#10131C] border border-white/10 p-4 sm:p-5 space-y-4"
    >
      {/* Header & Period Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <BarChart3
              className={`w-5 h-5 ${
                accentTheme === 'crimson' ? 'text-red-400' : 'text-[#33C1FF]'
              }`}
            />
            {title}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5">{subtitle}</p>
        </div>

        <div
          className="inline-flex p-1 rounded-xl bg-[#07080C] border border-white/10 self-start"
          role="tablist"
          aria-label="Periodo de gráfica de asistencia"
        >
          {(
            [
              { id: 'dia', label: 'Día' },
              { id: 'semana', label: 'Semana' },
              { id: 'mes', label: 'Mes' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={period === tab.id}
              onClick={() => setPeriod(tab.id)}
              className={`min-h-[38px] px-3.5 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                period === tab.id
                  ? activePillClass
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Optional Discipline Filter (for Dirección) */}
      {!lockedDiscipline && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(['ALL', 'Jiu-Jitsu', 'Boxeo', 'Jumping Fitness'] as const).map((disc) => {
            const active = disciplineFilter === disc;
            return (
              <button
                key={disc}
                type="button"
                onClick={() => setDisciplineFilter(disc)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold border cursor-pointer transition-colors ${
                  active
                    ? 'bg-[#00A8FF]/20 border-[#00A8FF] text-[#33C1FF]'
                    : 'bg-[#07080C] border-white/10 text-slate-300 hover:text-white'
                }`}
              >
                {disc === 'ALL' ? 'Todas las clases' : disc}
              </button>
            );
          })}
        </div>
      )}

      {/* Day Selector when inspecting Daily time slots */}
      {period === 'dia' && (
        <div className="grid grid-cols-5 gap-1.5">
          {WEEK_DAYS_MON_FRI.map((day) => {
            const active = selectedDay === day;
            return (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`min-h-[38px] rounded-xl text-xs font-bold border cursor-pointer transition-colors ${
                  active
                    ? accentTheme === 'crimson'
                      ? 'bg-red-600/25 border-red-500 text-white'
                      : 'bg-[#00A8FF]/20 border-[#00A8FF] text-white'
                    : 'bg-[#07080C] border-white/8 text-slate-400 hover:text-white'
                }`}
              >
                {day}
              </button>
            );
          })}
        </div>
      )}

      {/* 3 Compact KPI Highlights: Highest, Lowest, Total */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="rounded-xl bg-[#07080C] border border-emerald-500/30 p-3.5">
          <p className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5" />
            Más aforo
          </p>
          <p className="text-base font-black text-white mt-1 truncate">
            {analytics.highestSlot
              ? `${analytics.highestSlot.label} · ${analytics.highestSlot.booked} alum.`
              : 'Sin reservas aún'}
          </p>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">
            {analytics.highestSlot
              ? `${analytics.highestSlot.sublabel} (${analytics.highestSlot.occupancyPct}%)`
              : 'Aparecerá al recibir reservas reales'}
          </p>
        </div>

        <div className="rounded-xl bg-[#07080C] border border-amber-500/30 p-3.5">
          <p className="text-[11px] font-semibold text-amber-300 flex items-center gap-1.5">
            <TrendingDown className="w-3.5 h-3.5" />
            Menos aforo
          </p>
          <p className="text-base font-black text-white mt-1 truncate">
            {analytics.lowestSlot
              ? `${analytics.lowestSlot.label} · ${analytics.lowestSlot.booked} alum.`
              : 'Sin reservas aún'}
          </p>
          <p className="text-[11px] text-slate-400 truncate mt-0.5">
            {analytics.lowestSlot
              ? `${analytics.lowestSlot.sublabel} (${analytics.lowestSlot.occupancyPct}%)`
              : 'Aparecerá al recibir reservas reales'}
          </p>
        </div>

        <div className="rounded-xl bg-[#07080C] border border-white/10 p-3.5">
          <p className="text-[11px] font-semibold text-slate-400 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-[#33C1FF]" />
            Reservas reales ({period === 'dia' ? selectedDay : period})
          </p>
          <p className="text-base font-black font-mono text-white mt-1">
            {analytics.totalBookings}{' '}
            <span className="text-xs font-normal text-slate-400">
              / {analytics.totalCapacity} plazas ({analytics.avgOccupancyPct}%)
            </span>
          </p>
          <p className="text-[11px] text-slate-400 mt-0.5">
            100% datos reales · 0 ficticios
          </p>
        </div>
      </div>

      {/* Interactive Vertical Bar Chart */}
      <div className="rounded-xl bg-[#07080C] border border-white/8 p-4">
        <div className="flex items-end justify-between gap-1.5 sm:gap-3 h-44 pt-5">
          {analytics.bars.map((bar) => {
            const heightPct =
              bar.booked === 0
                ? 4
                : Math.max(12, Math.round((bar.booked / maxBarValue) * 100));
            const barBg = bar.isHighest
              ? 'bg-emerald-400'
              : bar.isLowest
                ? 'bg-amber-400'
                : bar.booked === 0
                  ? 'bg-white/10'
                  : defaultBarColor;

            return (
              <div
                key={bar.id}
                className="flex-1 min-w-0 h-full flex flex-col items-center justify-end gap-1.5 group"
                title={`${bar.label} (${bar.sublabel}): ${bar.booked}/${bar.capacity} alumnos (${bar.occupancyPct}%)`}
              >
                <span
                  className={`text-[11px] font-mono font-bold tabular-nums ${
                    bar.isHighest
                      ? 'text-emerald-300'
                      : bar.isLowest
                        ? 'text-amber-300'
                        : 'text-slate-300'
                  }`}
                >
                  {bar.booked}
                </span>
                <div className="w-full max-w-[36px] flex-1 flex items-end">
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${barBg}`}
                    style={{ height: `${heightPct}%` }}
                  />
                </div>
                <span className="text-[10px] sm:text-[11px] font-mono text-slate-300 truncate max-w-full">
                  {bar.label}
                </span>
              </div>
            );
          })}
        </div>

        <div className="mt-3 pt-2.5 border-t border-white/8 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400" />
              Mayor aforo
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-sm bg-amber-400" />
              Menor aforo
            </span>
          </div>
          <span>
            {analytics.totalBookings === 0
              ? '0 alumnos ficticios · En espera de primeras reservas reales'
              : 'Sincronizado en tiempo real con Dirección'}
          </span>
        </div>
      </div>
    </section>
  );
};
