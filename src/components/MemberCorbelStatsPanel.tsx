import React, { useMemo, useState } from 'react';
import { Award, Dumbbell } from 'lucide-react';
import type {
  CompletedWorkout,
  ConstancyPeriod,
  GymClassSession,
  MainTab,
  MemberProfile,
  PeerWorkoutChallenge,
} from '../types/gym';
import { buildMemberAnalyticsDataset } from '../utils/corbelAnalytics';
import {
  CorbelAnalyticsShell,
  CorbelDonut,
  CorbelEqualiser,
  CorbelHeatmap,
  CorbelKpiTile,
  CorbelLensBarChart,
  CorbelMiniBars,
  CorbelMiniRing,
  CorbelOdometer,
  CorbelScoreGauge,
  CorbelSegmented,
  CorbelSparkline,
} from './ui/corbel-analytics-kit';

interface MemberCorbelStatsPanelProps {
  profile: MemberProfile;
  completedWorkouts: CompletedWorkout[];
  bookedClasses: GymClassSession[];
  todayPeerChallenges: PeerWorkoutChallenge[];
  activeExercisesCount: number;
  period: ConstancyPeriod;
  onPeriodChange: (period: ConstancyPeriod) => void;
  onNavigate: (tab: MainTab) => void;
}

const PERIOD_ITEMS: { id: ConstancyPeriod; label: string }[] = [
  { id: 'semanal', label: 'Semanal' },
  { id: 'mensual', label: 'Mensual' },
  { id: 'anual', label: 'Anual' },
];

export const MemberCorbelStatsPanel: React.FC<MemberCorbelStatsPanelProps> = ({
  profile,
  completedWorkouts,
  bookedClasses,
  todayPeerChallenges,
  activeExercisesCount,
  period,
  onPeriodChange,
  onNavigate,
}) => {
  const [chartView, setChartView] = useState<'weekly' | 'sessions'>('weekly');

  const dataset = useMemo(
    () =>
      buildMemberAnalyticsDataset({
        profile,
        completedWorkouts,
        bookedClasses,
        todayPeerChallenges,
        activeExercisesCount,
        period,
      }),
    [
      profile,
      completedWorkouts,
      bookedClasses,
      todayPeerChallenges,
      activeExercisesCount,
      period,
    ]
  );

  const activeBars = chartView === 'weekly' ? dataset.weeklyBars : dataset.sessionBars;

  return (
    <CorbelAnalyticsShell className="space-y-4">
      {/* Header Bar synced with Constancy Period & Live Points Odometer */}
      <div className="fd-cb-pane p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-0.5">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
            Rendimiento del Socio · Estadísticas en Vivo
          </p>
          <h2 className="fd-cb-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            Tu Evolución y Métricas FitnessDreams
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <CorbelSegmented<ConstancyPeriod>
            items={PERIOD_ITEMS}
            value={period}
            onChange={onPeriodChange}
            label="Periodo de estadísticas del socio"
          />

          <div
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3 text-xs font-bold text-white"
            title="Puntos FitnessDreams acumulados para canjear en Club y Fit Café"
          >
            <Award className="w-3.5 h-3.5 text-[#33C1FF]" />
            <CorbelOdometer
              value={dataset.kpis.loyaltyPoints}
              className="text-sm font-bold text-[#33C1FF]"
            />
            <span className="text-slate-300 font-medium">pts</span>
          </div>

          <button
            type="button"
            onClick={() => onNavigate('entreno')}
            className="h-9 px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Dumbbell className="w-3.5 h-3.5" />
            <span>Entrenar</span>
          </button>
        </div>
      </div>

      {/* 4 Member Corporate KPI Tiles */}
      <section aria-label="Tus métricas principales" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CorbelKpiTile
          index={0}
          tone="cyan"
          label="Constancia"
          tip="Porcentaje de cumplimiento de tu objetivo de asistencia en el periodo elegido."
          value={dataset.kpis.constancyPct}
          format={(n) => `${Math.round(n)}%`}
          delta={dataset.kpis.constancyDelta}
          deltaLabel={`objetivo ${period}`}
          actionLabel="Ir a Entreno"
          onAction={() => onNavigate('entreno')}
          visual={<CorbelMiniBars values={dataset.kpis.constancySeries} />}
        />

        <CorbelKpiTile
          index={1}
          tone="ice"
          label="Volumen movido"
          tip="Kilos totales levantados acumulados en tus entrenamientos registrados."
          value={dataset.kpis.totalVolumeKg}
          format={(n) => `${Math.round(n).toLocaleString('es-ES')} kg`}
          delta={dataset.kpis.volumeDelta}
          deltaLabel="carga registrada"
          actionLabel="Ver rutinas"
          onAction={() => onNavigate('entreno')}
          visual={<CorbelSparkline points={dataset.kpis.volumeSpark} />}
        />

        <CorbelKpiTile
          index={2}
          tone="gold"
          label="Sesiones completadas"
          tip="Entrenamientos cerrados frente a tu meta del periodo."
          value={dataset.kpis.completedSessions}
          format={(n) => `${Math.round(n)}`}
          delta={dataset.kpis.sessionsDelta}
          deltaLabel={`meta ${dataset.kpis.goalSessions}`}
          actionLabel="Reservar clases"
          onAction={() => onNavigate('clases')}
          visual={
            <CorbelMiniRing
              share={Math.min(
                1,
                dataset.kpis.completedSessions / Math.max(1, dataset.kpis.goalSessions)
              )}
            />
          }
        />

        <CorbelKpiTile
          index={3}
          tone="emerald"
          label="Racha activa"
          tip="Días consecutivos manteniendo tu compromiso de entrenamiento en FitnessDreams."
          value={dataset.kpis.streakDays}
          format={(n) => `${Math.round(n)} días`}
          delta={dataset.kpis.streakDelta}
          deltaLabel={`${bookedClasses.length} clases · ${todayPeerChallenges.length} retos`}
          actionLabel="Ver Retos y Club"
          onAction={() => onNavigate('club')}
          visual={<CorbelEqualiser values={dataset.kpis.equaliserBars} />}
        />
      </section>

      {/* Row 2: Member Performance Score Gauge + Travelling Lens Volume Bar Chart */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-4 flex flex-col [&>section]:flex-1">
          <CorbelScoreGauge
            title="Índice de Rendimiento"
            tip="Puntuación de 0 a 100 que combina tu constancia, racha activa, sesiones completadas y reservas."
            score={dataset.performanceScore.score}
            delta={dataset.performanceScore.delta}
            headline={dataset.performanceScore.headline}
            detail={dataset.performanceScore.detail}
            actionLabel="Subir puntuación en Entreno"
            onAction={() => onNavigate('entreno')}
          />
        </div>

        <div className="xl:col-span-8">
          <CorbelLensBarChart
            title={
              chartView === 'weekly'
                ? 'Volumen y Ritmo por Día (Lun – Dom)'
                : 'Carga de Tus Últimas Sesiones'
            }
            subtitle="Desliza o pulsa en cada barra para ver kilos levantados y series completadas"
            tip="La lente azul eléctrico compara cada día o sesión frente a tu media personal."
            points={activeBars}
            primaryMetricLabel="Volumen"
            formatValue={(v) => `${Math.round(v).toLocaleString('es-ES')} kg`}
            formatAxis={(v) => (v >= 1000 ? `${(v / 1000).toFixed(1)}t` : `${v}`)}
            toggle={
              <CorbelSegmented<'weekly' | 'sessions'>
                small
                label="Cambiar vista de volumen"
                items={[
                  { id: 'weekly', label: 'Semana' },
                  { id: 'sessions', label: 'Sesiones' },
                ]}
                value={chartView}
                onChange={setChartView}
              />
            }
          />
        </div>
      </div>

      {/* Row 3: Personal Timing Heatmap + Muscle Group Donut */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7">
          <CorbelHeatmap
            title="Tu Ritmo y Mejores Franjas en Sala"
            tip="Cruza tus días de entrenamiento con la intensidad horaria de FitnessDreams Benidorm."
            rows={dataset.heatmap.rows}
            shortRows={dataset.heatmap.shortRows}
            cols={dataset.heatmap.cols}
            matrix={dataset.heatmap.matrix}
            unitLabel={dataset.heatmap.unitLabel}
            scopeKey={period}
          />
        </div>

        <div className="xl:col-span-5">
          <CorbelDonut
            title={dataset.donut.title}
            subtitle={dataset.donut.subtitle}
            tip="Pulsa cualquier grupo muscular para destacar su proporción en tu entrenamiento."
            total={dataset.donut.total}
            delta={dataset.donut.delta}
            unitLabel={dataset.donut.unitLabel}
            parts={dataset.donut.parts}
          />
        </div>
      </div>
    </CorbelAnalyticsShell>
  );
};
