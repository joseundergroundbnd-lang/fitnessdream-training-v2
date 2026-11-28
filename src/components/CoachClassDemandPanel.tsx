import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CalendarCheck,
  Clock,
  Flame,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { ClassDiscipline, GymClassSession } from '../types/gym';
import type { LiveClassBookingDoc } from '../services/liveGymService';
import type { DirectoryMemberWithSource } from '../utils/memberSync';
import { computeWeeklyClassDemand } from '../utils/coachInsights';

interface CoachClassDemandPanelProps {
  classes: GymClassSession[];
  liveBookings: LiveClassBookingDoc[];
  directoryMembers: DirectoryMemberWithSource[];
  coachName: string;
}

const DISCIPLINE_FILTERS: Array<'Todas' | ClassDiscipline> = [
  'Todas',
  'Jiu-Jitsu',
  'Boxeo',
  'Jumping Fitness',
];

const DISCIPLINE_COLORS: Record<
  ClassDiscipline,
  { bar: string; badge: string; dot: string }
> = {
  'Jiu-Jitsu': {
    bar: 'bg-[#00A8FF]',
    badge: 'bg-[#00A8FF]/18 border-[#00A8FF]/45 text-[#33C1FF]',
    dot: 'bg-[#00A8FF]',
  },
  Boxeo: {
    bar: 'bg-amber-400',
    badge: 'bg-amber-500/18 border-amber-400/45 text-amber-200',
    dot: 'bg-amber-400',
  },
  'Jumping Fitness': {
    bar: 'bg-emerald-400',
    badge: 'bg-emerald-500/18 border-emerald-400/45 text-emerald-200',
    dot: 'bg-emerald-400',
  },
};

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'FD';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

export const CoachClassDemandPanel: React.FC<CoachClassDemandPanelProps> = ({
  classes,
  liveBookings,
  directoryMembers,
  coachName,
}) => {
  const [disciplineFilter, setDisciplineFilter] = useState<'Todas' | ClassDiscipline>('Todas');
  const [dayFilter, setDayFilter] = useState<'Todos' | GymClassSession['day']>('Todos');

  const report = useMemo(
    () =>
      computeWeeklyClassDemand({
        classes,
        liveBookings,
        directoryMembers,
      }),
    [classes, liveBookings, directoryMembers]
  );

  const maxDailyBooked = useMemo(
    () => Math.max(1, ...report.dailyBars.map((d) => d.totalBooked)),
    [report.dailyBars]
  );

  const filteredClasses = useMemo(() => {
    return report.rankedClasses.filter((item) => {
      if (disciplineFilter !== 'Todas' && item.session.discipline !== disciplineFilter) {
        return false;
      }
      if (dayFilter !== 'Todos' && item.session.day !== dayFilter) {
        return false;
      }
      return true;
    });
  }, [report.rankedClasses, disciplineFilter, dayFilter]);

  return (
    <div className="space-y-6">
      {/* Top KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 space-y-1">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <CalendarCheck className="w-3.5 h-3.5 text-[#33C1FF]" />
            <span>Reservas esta semana</span>
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-white">
            {report.totalWeeklyBookings}{' '}
            <span className="text-sm font-normal text-slate-400">
              / {report.totalWeeklyCapacity} plazas
            </span>
          </p>
          <p className="text-[11px] text-slate-400">
            Control compartido · Coach {coachName}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border border-white/10 p-4 space-y-1">
          <p className="text-xs text-slate-400 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-emerald-400" />
            <span>Ocupación media semanal</span>
          </p>
          <p className="text-2xl font-black font-mono tabular-nums text-emerald-300">
            {report.averageOccupancyPct}%
          </p>
          <p className="text-[11px] text-slate-400">
            {liveBookings.filter((b) => b.status === 'confirmada').length} reservas en directo en la
            nube
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border border-amber-500/35 p-4 space-y-1">
          <p className="text-xs text-amber-300 flex items-center gap-1.5 font-semibold">
            <Flame className="w-3.5 h-3.5 text-amber-400" />
            <span>Clase más demandada</span>
          </p>
          <p className="text-base font-bold text-white truncate">
            {report.topClass ? report.topClass.session.title : 'Sin clases'}
          </p>
          <p className="text-[11px] text-amber-200/90 font-mono">
            {report.topClass
              ? `${report.topClass.session.day} ${report.topClass.session.time} · ${report.topClass.totalBooked}/${report.topClass.session.capacity} (${report.topClass.occupancyPct}%)`
              : '—'}
          </p>
        </div>

        <div className="rounded-2xl bg-[#0D121B] border border-[#00A8FF]/35 p-4 space-y-1">
          <p className="text-xs text-[#33C1FF] flex items-center gap-1.5 font-semibold">
            <BarChart3 className="w-3.5 h-3.5 text-[#00A8FF]" />
            <span>Disciplina líder</span>
          </p>
          <p className="text-base font-bold text-white truncate">
            {report.topDiscipline ? report.topDiscipline.discipline : '—'}
          </p>
          <p className="text-[11px] text-slate-300 font-mono">
            {report.topDiscipline
              ? `${report.topDiscipline.totalBooked} socios · ${report.topDiscipline.occupancyPct}% lleno`
              : '—'}
          </p>
        </div>
      </div>

      {/* Weekly Demand Chart + Ranking of Most Demanded Classes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Stacked Weekly Demand Bar Chart (Mon-Sat) */}
        <section
          aria-label="Gráfica semanal de demanda de clases"
          className="xl:col-span-7 rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-[#33C1FF]">
                Gráfica semanal de demanda
              </p>
              <h3 className="text-lg font-bold text-white mt-0.5">
                Socios reservados por día y disciplina (Lun – Sáb)
              </h3>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
              {(['Jiu-Jitsu', 'Boxeo', 'Jumping Fitness'] as ClassDiscipline[]).map((disc) => (
                <span key={disc} className="inline-flex items-center gap-1.5">
                  <span className={`w-2.5 h-2.5 rounded-sm ${DISCIPLINE_COLORS[disc].dot}`} />
                  <span>{disc}</span>
                </span>
              ))}
            </div>
          </div>

          {/* Bar chart canvas */}
          <div className="rounded-xl bg-[#06080D] border border-white/8 p-4 pt-6">
            <div className="grid grid-cols-6 gap-2.5 sm:gap-4 items-end h-52">
              {report.dailyBars.map((bar) => {
                const heightPct = Math.max(
                  bar.totalBooked > 0 ? 12 : 4,
                  Math.round((bar.totalBooked / maxDailyBooked) * 100)
                );
                const bjjPct =
                  bar.totalBooked > 0
                    ? Math.round((bar.byDiscipline['Jiu-Jitsu'] / bar.totalBooked) * 100)
                    : 0;
                const boxPct =
                  bar.totalBooked > 0
                    ? Math.round((bar.byDiscipline.Boxeo / bar.totalBooked) * 100)
                    : 0;
                const jmpPct = Math.max(0, 100 - bjjPct - boxPct);
                const isSelectedDay = dayFilter === bar.day;

                return (
                  <button
                    key={bar.day}
                    type="button"
                    onClick={() =>
                      setDayFilter((prev) => (prev === bar.day ? 'Todos' : bar.day))
                    }
                    aria-pressed={isSelectedDay}
                    className={`h-full flex flex-col items-center justify-end gap-1.5 group cursor-pointer rounded-xl p-1 transition-colors ${
                      isSelectedDay ? 'bg-white/8 ring-1 ring-[#00A8FF]/60' : 'hover:bg-white/4'
                    }`}
                  >
                    <span className="text-[11px] font-mono font-bold text-white tabular-nums">
                      {bar.totalBooked}
                    </span>
                    <div className="w-full max-w-[44px] flex-1 flex items-end">
                      <div
                        style={{ height: `${heightPct}%` }}
                        className="w-full rounded-t-lg overflow-hidden flex flex-col justify-end bg-white/8 border border-white/10 transition-all"
                      >
                        {bar.byDiscipline['Jumping Fitness'] > 0 && (
                          <div
                            style={{ height: `${jmpPct}%` }}
                            className="w-full bg-emerald-400"
                            title={`Jumping Fitness: ${bar.byDiscipline['Jumping Fitness']}`}
                          />
                        )}
                        {bar.byDiscipline.Boxeo > 0 && (
                          <div
                            style={{ height: `${boxPct}%` }}
                            className="w-full bg-amber-400"
                            title={`Boxeo: ${bar.byDiscipline.Boxeo}`}
                          />
                        )}
                        {bar.byDiscipline['Jiu-Jitsu'] > 0 && (
                          <div
                            style={{ height: `${bjjPct}%` }}
                            className="w-full bg-[#00A8FF]"
                            title={`Jiu-Jitsu: ${bar.byDiscipline['Jiu-Jitsu']}`}
                          />
                        )}
                      </div>
                    </div>
                    <span className="text-xs font-bold text-slate-200">{bar.day}</span>
                    <span className="text-[10px] font-mono text-slate-400 tabular-nums">
                      {bar.occupancyPct}%
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Discipline breakdown horizontal bars */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {report.disciplineSummaries.map((disc) => (
              <div
                key={disc.discipline}
                className="rounded-xl bg-[#06080D] border border-white/10 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-white">{disc.discipline}</span>
                  <span className="text-xs font-mono font-bold text-slate-200 tabular-nums">
                    {disc.occupancyPct}%
                  </span>
                </div>
                <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, disc.occupancyPct)}%` }}
                    className={`h-full rounded-full ${DISCIPLINE_COLORS[disc.discipline].bar}`}
                  />
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {disc.totalBooked}/{disc.totalCapacity} plazas · {disc.sessionsCount} clases/sem
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Ranking: Most Demanded Classes of the Week */}
        <section className="xl:col-span-5 rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
          <div>
            <p className="text-xs font-semibold text-amber-300">
              Top Demanda Semanal
            </p>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Clases que más demandan los socios
            </h3>
          </div>

          <div className="space-y-2.5">
            {report.rankedClasses.slice(0, 6).map((item, idx) => (
              <div
                key={item.session.id}
                className="rounded-xl bg-[#06080D] border border-white/8 p-3 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-6 h-6 rounded-lg font-mono text-xs font-black flex items-center justify-center shrink-0 ${
                        idx === 0
                          ? 'bg-amber-400 text-[#04070D]'
                          : 'bg-white/10 text-slate-200'
                      }`}
                    >
                      {idx + 1}
                    </span>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-white truncate">{item.session.title}</p>
                      <p className="text-[11px] text-slate-400">
                        {item.session.day} · {item.session.time} · {item.session.instructor}
                      </p>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono font-bold text-white tabular-nums">
                      {item.totalBooked}/{item.session.capacity}
                    </p>
                    <p
                      className={`text-[10px] font-mono font-bold ${
                        item.occupancyPct >= 85 ? 'text-amber-300' : 'text-emerald-300'
                      }`}
                    >
                      {item.occupancyPct}%
                    </p>
                  </div>
                </div>
                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    style={{ width: `${Math.min(100, item.occupancyPct)}%` }}
                    className={`h-full rounded-full ${DISCIPLINE_COLORS[item.session.discipline].bar}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Detailed Class Roster: Which Members Have Booked Each Class */}
      <section className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#33C1FF]">
              Listado de Reservas por Clase
            </p>
            <h3 className="text-lg font-bold text-white mt-0.5">
              Qué socios han reservado cada clase esta semana
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {DISCIPLINE_FILTERS.map((disc) => (
              <button
                key={disc}
                type="button"
                onClick={() => setDisciplineFilter(disc)}
                className={`min-h-[36px] px-3 rounded-lg text-xs font-bold cursor-pointer transition-colors ${
                  disciplineFilter === disc
                    ? 'bg-[#00A8FF] text-[#04070D]'
                    : 'bg-[#06080D] border border-white/12 text-slate-300 hover:text-white'
                }`}
              >
                {disc}
              </button>
            ))}
            {dayFilter !== 'Todos' && (
              <button
                type="button"
                onClick={() => setDayFilter('Todos')}
                className="min-h-[36px] px-2.5 rounded-lg bg-amber-500/18 border border-amber-400/45 text-amber-200 text-xs font-semibold cursor-pointer"
              >
                Día: {dayFilter} ×
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredClasses.map((item) => {
            const discStyle = DISCIPLINE_COLORS[item.session.discipline];
            return (
              <article
                key={item.session.id}
                className="rounded-xl bg-[#06080D] border border-white/10 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-md border text-[10px] font-bold uppercase tracking-wider ${discStyle.badge}`}
                    >
                      {item.session.discipline}
                    </span>
                    <h4 className="text-sm font-bold text-white mt-1.5 truncate">
                      {item.session.title}
                    </h4>
                    <p className="text-xs text-slate-400 flex items-center gap-1.5 mt-0.5">
                      <Clock className="w-3.5 h-3.5 text-slate-500 shrink-0" />
                      <span>
                        {item.session.day} · {item.session.time} ({item.session.durationMin} min) ·{' '}
                        {item.session.instructor}
                      </span>
                    </p>
                  </div>

                  <div className="text-right shrink-0">
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-mono font-bold ${
                        item.occupancyPct >= 85
                          ? 'bg-amber-500/20 text-amber-200'
                          : 'bg-white/8 text-slate-200'
                      }`}
                    >
                      <Users className="w-3.5 h-3.5" />
                      {item.totalBooked}/{item.session.capacity}
                    </span>
                  </div>
                </div>

                {/* Booked members list */}
                <div className="pt-2 border-t border-white/8 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-400">
                    Socios apuntados ({item.attendees.length} mostrados · {item.totalBooked}{' '}
                    totales):
                  </p>
                  {item.attendees.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {item.attendees.map((person) => (
                        <div
                          key={person.id}
                          className={`inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border text-xs ${
                            person.isLive
                              ? 'bg-emerald-950/45 border-emerald-500/40 text-emerald-100'
                              : 'bg-[#0D121B] border-white/10 text-slate-200'
                          }`}
                        >
                          {person.avatarUrl ? (
                            <img
                              src={person.avatarUrl}
                              alt={person.name}
                              referrerPolicy="no-referrer"
                              className="w-5 h-5 rounded-md object-cover object-top shrink-0"
                            />
                          ) : (
                            <span className="w-5 h-5 rounded-md bg-white/10 text-[10px] font-bold text-white flex items-center justify-center shrink-0">
                              {getInitials(person.name)}
                            </span>
                          )}
                          <span className="font-semibold">{person.name}</span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {person.memberCode}
                          </span>
                          {person.isLive && (
                            <span className="text-[9px] font-mono uppercase text-emerald-300">
                              Live
                            </span>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">Sin reservas confirmadas todavía.</p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
};
