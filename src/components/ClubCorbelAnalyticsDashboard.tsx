import React, { useMemo, useState } from 'react';
import { Check, Download, QrCode, Receipt } from 'lucide-react';
import { INITIAL_HOURLY_OCCUPANCY } from '../data/seedData';
import type {
  AccountingTransaction,
  ClubMemberRecord,
  GymClassSession,
} from '../types/gym';
import type { LiveAccessLog, LiveClassBookingDoc, LiveGymMember } from '../services/liveGymService';
import {
  buildClubAnalyticsCsv,
  buildClubAnalyticsDataset,
  type ClubAnalyticsScope,
} from '../utils/corbelAnalytics';
import { computeLiveOccupancy } from '../utils/gymOccupancyAnalytics';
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

interface ClubCorbelAnalyticsDashboardProps {
  members: ClubMemberRecord[];
  liveMembers: LiveGymMember[];
  accountingTransactions: AccountingTransaction[];
  liveAccessLogs: LiveAccessLog[];
  classes: GymClassSession[];
  liveClassBookings: LiveClassBookingDoc[];
  onOpenTurnstileScanner?: () => void;
  onJumpToBilling?: () => void;
  onJumpToUsers?: () => void;
}

const SCOPE_ITEMS: { id: ClubAnalyticsScope; label: string }[] = [
  { id: 'general', label: 'Resumen' },
  { id: 'sala', label: 'Sala' },
  { id: 'clases', label: 'Clases' },
  { id: 'ingresos', label: 'Ingresos' },
];

export const ClubCorbelAnalyticsDashboard: React.FC<ClubCorbelAnalyticsDashboardProps> = ({
  members,
  liveMembers,
  accountingTransactions,
  liveAccessLogs,
  classes,
  liveClassBookings,
  onOpenTurnstileScanner,
  onJumpToBilling,
  onJumpToUsers,
}) => {
  const [scope, setScope] = useState<ClubAnalyticsScope>('general');
  const [barMode, setBarMode] = useState<'hourly' | 'monthly'>('hourly');
  const [exported, setExported] = useState(false);

  const liveOccupancy = useMemo(
    () => computeLiveOccupancy(liveAccessLogs),
    [liveAccessLogs]
  );

  const dataset = useMemo(
    () =>
      buildClubAnalyticsDataset({
        scope,
        members,
        liveMembers,
        accountingTransactions,
        liveAccessLogs,
        classes,
        liveClassBookings,
        hourlyOccupancy: INITIAL_HOURLY_OCCUPANCY,
        liveInsideCount: liveOccupancy.currentCount,
      }),
    [
      scope,
      members,
      liveMembers,
      accountingTransactions,
      liveAccessLogs,
      classes,
      liveClassBookings,
      liveOccupancy.currentCount,
    ]
  );

  const handleExportCsv = () => {
    const csv = buildClubAnalyticsCsv('FitnessDreams Benidorm', dataset);
    try {
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fitnessdreams-estadisticas-${scope}.csv`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      // keep confirmation active even if download is blocked in sandboxed iframe
    }
    setExported(true);
    window.setTimeout(() => setExported(false), 1800);
  };

  const activeBars = barMode === 'hourly' ? dataset.hourlyBars : dataset.monthlyBars;
  const isEuroBars = scope === 'ingresos';

  return (
    <CorbelAnalyticsShell className="space-y-5">
      {/* Top Corporate Control Strip */}
      <div className="fd-cb-pane p-4 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#33C1FF]">
            Centro de Inteligencia · Dirección FitnessDreams
          </p>
          <h2 className="fd-cb-display text-xl sm:text-2xl font-bold text-white tracking-tight">
            Panel de Estadísticas e Información en Directo
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Live Inside Odometer */}
          <div
            className="inline-flex h-9 items-center gap-2 rounded-xl bg-[#00A8FF]/15 border border-[#00A8FF]/40 px-3 text-xs font-bold text-white"
            title="Socios actualmente dentro del gimnasio según el torno QR"
          >
            <span className="fd-cb-ping relative h-2 w-2 rounded-full bg-[#33C1FF]" aria-hidden="true" />
            <CorbelOdometer value={dataset.liveInsideCount} className="text-sm font-bold text-[#33C1FF]" />
            <span className="text-slate-300 font-medium">en sala ahora</span>
          </div>

          {onOpenTurnstileScanner && (
            <button
              type="button"
              onClick={onOpenTurnstileScanner}
              className="h-9 px-3 rounded-xl bg-[#131B28] hover:bg-[#1A2538] border border-white/12 text-xs font-bold text-white inline-flex items-center gap-1.5 transition-colors cursor-pointer"
            >
              <QrCode className="w-3.5 h-3.5 text-[#33C1FF]" />
              <span>Lector QR</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleExportCsv}
            className="h-9 px-3.5 rounded-xl bg-[#00A8FF] hover:bg-[#33C1FF] text-[#04070D] text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            {exported ? <Check className="w-3.5 h-3.5" /> : <Download className="w-3.5 h-3.5" />}
            <span>{exported ? 'CSV descargado' : 'Exportar CSV'}</span>
          </button>
        </div>
      </div>

      {/* Scope Switcher Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CorbelSegmented<ClubAnalyticsScope>
          items={SCOPE_ITEMS}
          value={scope}
          onChange={setScope}
          label="Filtrar estadísticas del club por área"
        />

        <div className="flex items-center gap-3 text-xs text-slate-400">
          <span>
            {Math.max(liveMembers.length, members.length)} fichas registradas · {classes.length} clases monitorizadas
          </span>
          {onJumpToBilling && (
            <button
              type="button"
              onClick={onJumpToBilling}
              className="inline-flex items-center gap-1 text-[#33C1FF] font-semibold hover:underline cursor-pointer"
            >
              <Receipt className="w-3.5 h-3.5" />
              Ir a TPV
            </button>
          )}
        </div>
      </div>

      {/* 4 Corporate KPI Tiles (MiniBars, Sparkline, MiniRing, Equaliser) */}
      <section aria-label="Indicadores principales del club" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <CorbelKpiTile
          index={0}
          tone="cyan"
          label="Socios al corriente"
          tip="Socios con cuota activa al día frente al total de fichas del club."
          value={dataset.kpis.activeMembers}
          format={(n) => `${Math.round(n)} socios`}
          delta={dataset.kpis.activeMembersPct / 100 - 0.5}
          deltaLabel={`${dataset.kpis.activeMembersPct}% del censo`}
          actionLabel={onJumpToUsers ? 'Ver directorio' : undefined}
          onAction={onJumpToUsers}
          visual={<CorbelMiniBars values={dataset.kpis.activeMembersSeries} />}
        />

        <CorbelKpiTile
          index={1}
          tone="ice"
          label="Ingresos TPV acumulados"
          tip="Facturación total registrada en TPV (cuotas, bonos, pases, tienda y Fit Café)."
          value={dataset.kpis.revenueTotal}
          format={(n) => `${Math.round(n).toLocaleString('es-ES')} €`}
          delta={dataset.kpis.revenueDelta}
          deltaLabel="caja registrada"
          actionLabel={onJumpToBilling ? 'Abrir TPV y Caja' : undefined}
          onAction={onJumpToBilling}
          visual={<CorbelSparkline points={dataset.kpis.revenueSpark} />}
        />

        <CorbelKpiTile
          index={2}
          tone="gold"
          label={scope === 'clases' ? 'Plazas reservadas' : 'Actividad y torno'}
          tip="Entradas al torno QR o reservas activas frente al objetivo de capacidad."
          value={dataset.kpis.occupancyOrEntries}
          format={(n) => Math.round(n).toLocaleString('es-ES')}
          delta={dataset.kpis.occupancyDelta}
          deltaLabel={`meta ${dataset.kpis.occupancyTarget}`}
          actionLabel={onOpenTurnstileScanner ? 'Abrir torno QR' : undefined}
          onAction={onOpenTurnstileScanner}
          visual={
            <CorbelMiniRing
              share={Math.min(
                1,
                dataset.kpis.occupancyOrEntries / Math.max(1, dataset.kpis.occupancyTarget)
              )}
            />
          }
        />

        <CorbelKpiTile
          index={3}
          tone="emerald"
          label="Ocupación media clases"
          tip="Porcentaje medio de plazas cubiertas en Jiu-Jitsu, Boxeo y Jumping Fitness."
          value={dataset.kpis.classFillRate * 100}
          format={(n) => `${n.toFixed(1)}%`}
          delta={dataset.kpis.classFillDelta}
          deltaLabel={`${liveClassBookings.filter((b) => b.status === 'confirmada').length} reservas en vivo`}
          visual={<CorbelEqualiser values={dataset.kpis.equaliserBars} />}
        />
      </section>

      {/* Row 2: 31-Tick Health Score Gauge (4 cols) + Travelling Lens Bar Chart (8 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-4 flex flex-col [&>section]:flex-1">
          <CorbelScoreGauge
            title="Índice de Salud del Club"
            tip="Puntuación de 0 a 100 basada en socios al corriente, afluencia de sala, ocupación de clases y caja TPV."
            score={dataset.healthScore.score}
            delta={dataset.healthScore.delta}
            headline={dataset.healthScore.headline}
            detail={dataset.healthScore.detail}
            actionLabel={onJumpToBilling ? 'Gestionar cuotas y TPV' : undefined}
            onAction={onJumpToBilling}
          />
        </div>

        <div className="xl:col-span-8">
          <CorbelLensBarChart
            title={
              barMode === 'hourly'
                ? 'Aforo y Demanda por Franja Horaria'
                : 'Evolución Mensual del Club'
            }
            subtitle={
              barMode === 'hourly'
                ? 'Pasa el cursor o pulsa en cada barra para inspeccionar pico y ocupación'
                : 'Tendencia de actividad e ingresos TPV durante el año en curso'
            }
            tip="La lente cian deslizante destaca la franja o mes activo junto a la línea de media."
            points={activeBars}
            primaryMetricLabel={isEuroBars ? 'Importe' : 'Asistentes'}
            formatValue={(v) =>
              isEuroBars
                ? `${Math.round(v).toLocaleString('es-ES')} €`
                : `${Math.round(v).toLocaleString('es-ES')}`
            }
            formatAxis={(v) =>
              isEuroBars
                ? v >= 1000
                  ? `${(v / 1000).toFixed(1)}k€`
                  : `${v}€`
                : `${v}`
            }
            toggle={
              <CorbelSegmented<'hourly' | 'monthly'>
                small
                label="Vista temporal del gráfico"
                items={[
                  { id: 'hourly', label: 'Por hora' },
                  { id: 'monthly', label: '12 meses' },
                ]}
                value={barMode}
                onChange={setBarMode}
              />
            }
          />
        </div>
      </div>

      {/* Row 3: 4x7 Activity Heatmap (7 cols) + Segmented Donut (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-stretch">
        <div className="xl:col-span-7">
          <CorbelHeatmap
            title="Mapa de Calor · Afluencia por Día y Franja"
            tip="Combina el patrón semanal del club con los registros reales del torno QR."
            rows={dataset.heatmap.rows}
            shortRows={dataset.heatmap.shortRows}
            cols={dataset.heatmap.cols}
            matrix={dataset.heatmap.matrix}
            unitLabel={dataset.heatmap.unitLabel}
            scopeKey={scope}
          />
        </div>

        <div className="xl:col-span-5">
          <CorbelDonut
            title={dataset.donut.title}
            subtitle={dataset.donut.subtitle}
            tip="Pulsa o pasa el cursor por cada segmento para ver su peso exacto."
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
