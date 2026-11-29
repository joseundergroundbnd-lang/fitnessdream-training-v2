import React, { useMemo, useState } from 'react';
import { RealQrCode } from './RealQrCode';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Clock,
  Download,
  LogIn,
  LogOut,
  Plus,
  QrCode,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { StaffEmployee, StaffTimeLog } from '../types/gym';
import {
  buildMonthlyStaffAttendanceCsv,
  buildStaffQrPayload,
  formatMinutesAsHours,
  isEndOfMonthAttendanceReminder,
} from '../utils/direccionLogic';

interface StaffTimeClockPanelProps {
  employees: StaffEmployee[];
  timeLogs: StaffTimeLog[];
  onClockToggle: (employee: StaffEmployee, source: 'qr' | 'manual') => Promise<void> | void;
  onAddEmployee: (employee: StaffEmployee) => void;
  onOpenScanner?: () => void;
}

export const StaffTimeClockPanel: React.FC<StaffTimeClockPanelProps> = ({
  employees,
  timeLogs,
  onClockToggle,
  onAddEmployee,
  onOpenScanner,
}) => {
  const reminder = useMemo(() => isEndOfMonthAttendanceReminder(new Date()), []);
  const [selectedMonth, setSelectedMonth] = useState(reminder.yearMonth);
  const [qrEmployee, setQrEmployee] = useState<StaffEmployee | null>(null);
  const [busyEmpId, setBusyEmpId] = useState<string | null>(null);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState('Monitor / Sala');
  const [newShift, setNewShift] = useState('09:00 - 17:00');
  const [feedback, setFeedback] = useState<string | null>(null);

  const todayIso = useMemo(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
      now.getDate()
    ).padStart(2, '0')}`;
  }, []);

  const openShiftsByEmployee = useMemo(() => {
    const map = new Map<string, StaffTimeLog>();
    for (const log of timeLogs) {
      if (log.dateIso === todayIso && !log.clockOutIso && !map.has(log.employeeId)) {
        map.set(log.employeeId, log);
      }
    }
    return map;
  }, [timeLogs, todayIso]);

  const monthLogs = useMemo(
    () => timeLogs.filter((l) => l.dateIso.startsWith(selectedMonth)),
    [timeLogs, selectedMonth]
  );

  const monthlySummaryByEmployee = useMemo(() => {
    const map = new Map<string, { shifts: number; minutes: number }>();
    for (const log of monthLogs) {
      const prev = map.get(log.employeeId) ?? { shifts: 0, minutes: 0 };
      prev.shifts += 1;
      prev.minutes += log.workedMinutes;
      map.set(log.employeeId, prev);
    }
    return map;
  }, [monthLogs]);

  const handleToggle = async (emp: StaffEmployee) => {
    setBusyEmpId(emp.id);
    try {
      await onClockToggle(emp, 'manual');
      const wasOpen = openShiftsByEmployee.has(emp.id);
      setFeedback(
        wasOpen
          ? `Salida registrada para ${emp.name}. Jornada cerrada y guardada en el registro legal.`
          : `Entrada registrada para ${emp.name}. Ya figura En turno.`
      );
    } finally {
      setBusyEmpId(null);
    }
  };

  const handleDownloadMonthlyCsv = () => {
    const csvContent = buildMonthlyStaffAttendanceCsv(timeLogs, selectedMonth);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `registro-horario-fitnessdreams-${selectedMonth}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setFeedback(`Fichero legal mensual descargado: registro-horario-fitnessdreams-${selectedMonth}.csv`);
  };

  const handleCreateEmployee = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newName.trim();
    if (!cleanName) return;
    const slug = cleanName
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 20);
    const emp: StaffEmployee = {
      id: `emp-${slug || Date.now()}`,
      name: cleanName,
      role: newRole.trim() || 'Equipo FitnessDreams',
      defaultShiftLabel: newShift.trim() || '09:00 - 17:00',
    };
    onAddEmployee(emp);
    setNewName('');
    setShowAddForm(false);
    setFeedback(`Empleado ${emp.name} añadido con su QR personal de fichaje.`);
  };

  const activeCount = openShiftsByEmployee.size;

  return (
    <div className="space-y-5">
      {/* Legal End-of-Month Reminder Banner */}
      <section
        className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
          reminder.isReminderWindow
            ? 'bg-gradient-to-r from-amber-500/20 via-[#0D121B] to-[#0D121B] border-amber-400/60'
            : 'bg-[#0D121B] border-amber-400/25'
        }`}
      >
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
              {reminder.isReminderWindow ? (
                <AlertTriangle className="w-4 h-4 text-amber-300" />
              ) : (
                <ShieldCheck className="w-4 h-4 text-amber-300" />
              )}
              Control Horario Legal Obligatorio (RD-ley 8/2019)
            </span>
            {reminder.isReminderWindow && (
              <span className="px-2 py-0.5 rounded-md bg-amber-400 text-[#04070D] text-[11px] font-bold">
                {reminder.isLastDay
                  ? 'HOY ÚLTIMO DÍA DE MES · DESCARGAR FICHERO'
                  : `Faltan ${reminder.daysLeftInMonth} días para cierre de mes`}
              </span>
            )}
          </div>
          <p className="text-xs text-slate-300 max-w-2xl leading-relaxed">
            Cada empleado escanea su <strong className="text-white">QR personal al entrar y al salir</strong> del
            gimnasio. Todas las jornadas quedan guardadas diariamente para descargar el informe oficial al final de mes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <label className="sr-only" htmlFor="staff-month-picker">
            Mes del registro horario
          </label>
          <input
            id="staff-month-picker"
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="min-h-[42px] px-3 rounded-xl bg-[#06080D] border border-white/15 text-xs text-white font-mono focus:outline-none focus:border-amber-400"
          />
          <button
            type="button"
            onClick={handleDownloadMonthlyCsv}
            className="min-h-[42px] px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors"
          >
            <Download className="w-4 h-4" />
            Descargar fichero mes ({selectedMonth})
          </button>
          {onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="min-h-[42px] px-3.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white flex items-center gap-1.5 cursor-pointer"
            >
              <QrCode className="w-4 h-4 text-amber-300" />
              Escanear QR empleado
            </button>
          )}
        </div>
      </section>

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
            aria-label="Cerrar aviso de fichaje"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Employee Cards + Live Status + QR Pass */}
      <section className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-bold text-white flex items-center gap-2">
              <CalendarClock className="w-5 h-5 text-amber-400" />
              Plantilla y Fichaje en Vivo
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {activeCount} de {employees.length} empleados en turno ahora · Pulsa «Ver QR» para entregar su pase de fichaje.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="min-h-[38px] px-3.5 rounded-xl bg-amber-400/15 hover:bg-amber-400/25 border border-amber-400/40 text-xs font-bold text-amber-200 flex items-center gap-1.5 cursor-pointer"
          >
            <UserPlus className="w-4 h-4" />
            Añadir empleado
          </button>
        </div>

        {showAddForm && (
          <form
            onSubmit={handleCreateEmployee}
            className="rounded-xl bg-[#06080D] border border-amber-400/35 p-4 grid grid-cols-1 sm:grid-cols-4 gap-3 items-end"
          >
            <div>
              <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                Nombre completo *
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Ej. Carlos Ruiz"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300 font-semibold block mb-1">Puesto</label>
              <input
                type="text"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
                placeholder="Ej. Recepción / Coach"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-300 font-semibold block mb-1">
                Turno habitual
              </label>
              <input
                type="text"
                value={newShift}
                onChange={(e) => setNewShift(e.target.value)}
                placeholder="09:00 - 17:00"
                className="w-full min-h-[40px] px-3 rounded-lg bg-[#0D121B] border border-white/15 text-xs text-white focus:outline-none focus:border-amber-400"
              />
            </div>
            <button
              type="submit"
              className="min-h-[40px] px-4 rounded-lg bg-amber-400 hover:bg-amber-300 text-[#04070D] text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              Guardar empleado
            </button>
          </form>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {employees.map((emp) => {
            const openShift = openShiftsByEmployee.get(emp.id);
            const monthStats = monthlySummaryByEmployee.get(emp.id) ?? { shifts: 0, minutes: 0 };
            const isWorking = Boolean(openShift);
            return (
              <article
                key={emp.id}
                className={`rounded-xl border p-4 flex flex-col justify-between gap-3 ${
                  isWorking
                    ? 'bg-emerald-500/8 border-emerald-400/40'
                    : 'bg-[#06080D] border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-11 h-11 rounded-xl bg-[#0D121B] border border-white/15 overflow-hidden shrink-0 flex items-center justify-center text-sm font-bold text-amber-300">
                      {emp.avatarUrl ? (
                        <img
                          src={emp.avatarUrl}
                          alt={emp.name}
                          className="w-full h-full object-cover object-top"
                        />
                      ) : (
                        emp.name.slice(0, 2).toUpperCase()
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-white truncate">{emp.name}</p>
                      <p className="text-[11px] text-slate-400 truncate">{emp.role}</p>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        Turno: {emp.defaultShiftLabel}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[11px] font-bold shrink-0 ${
                      isWorking
                        ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/40'
                        : 'bg-white/8 text-slate-400 border border-white/10'
                    }`}
                  >
                    {isWorking ? `En turno · ${openShift?.clockInLabel}` : 'Fuera'}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] text-slate-300 bg-[#0D121B]/80 border border-white/8 rounded-lg px-3 py-2">
                  <span>Acumulado {selectedMonth}:</span>
                  <span className="font-mono font-bold text-amber-300">
                    {formatMinutesAsHours(monthStats.minutes)} ({monthStats.shifts} jornadas)
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    disabled={busyEmpId === emp.id}
                    onClick={() => void handleToggle(emp)}
                    className={`min-h-[38px] px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60 ${
                      isWorking
                        ? 'bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/50 text-rose-200'
                        : 'bg-emerald-500 hover:bg-emerald-400 text-[#04070D]'
                    }`}
                  >
                    {isWorking ? <LogOut className="w-3.5 h-3.5" /> : <LogIn className="w-3.5 h-3.5" />}
                    {isWorking ? 'Fichar Salida' : 'Fichar Entrada'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setQrEmployee(emp)}
                    className="min-h-[38px] px-3 rounded-lg bg-white/8 hover:bg-white/15 border border-white/12 text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <QrCode className="w-3.5 h-3.5 text-amber-300" />
                    Ver QR
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Daily Attendance Log Table */}
      <section className="rounded-2xl bg-[#0D121B] border border-white/10 p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-amber-400" />
            Historial Diario de Fichajes ({selectedMonth})
          </h3>
          <span className="text-xs font-mono text-slate-400">{monthLogs.length} registros</span>
        </div>

        {monthLogs.length === 0 ? (
          <div className="rounded-xl bg-[#06080D] border border-white/8 p-6 text-center text-xs text-slate-400">
            No hay fichajes registrados todavía para {selectedMonth}.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-white/10 text-slate-400">
                  <th className="py-2.5 pr-3 font-semibold">Fecha</th>
                  <th className="py-2.5 px-3 font-semibold">Empleado</th>
                  <th className="py-2.5 px-3 font-semibold">Entrada</th>
                  <th className="py-2.5 px-3 font-semibold">Salida</th>
                  <th className="py-2.5 px-3 font-semibold">Total</th>
                  <th className="py-2.5 pl-3 font-semibold text-right">Origen</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/8">
                {monthLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-white/[0.02]">
                    <td className="py-2.5 pr-3 font-mono text-slate-300 whitespace-nowrap">
                      {log.dateIso}
                    </td>
                    <td className="py-2.5 px-3">
                      <p className="font-semibold text-white">{log.employeeName}</p>
                      <p className="text-[11px] text-slate-400">{log.employeeRole}</p>
                    </td>
                    <td className="py-2.5 px-3 font-mono text-emerald-300 font-semibold">
                      {log.clockInLabel}
                    </td>
                    <td className="py-2.5 px-3 font-mono">
                      {log.clockOutLabel ? (
                        <span className="text-slate-200 font-semibold">{log.clockOutLabel}</span>
                      ) : (
                        <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                          En turno
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 font-mono text-amber-300 font-semibold">
                      {log.clockOutLabel ? formatMinutesAsHours(log.workedMinutes) : 'En curso'}
                    </td>
                    <td className="py-2.5 pl-3 text-right">
                      <span className="px-2 py-0.5 rounded bg-white/8 text-slate-300 text-[10px] font-semibold">
                        {log.source === 'qr' ? 'QR Torno' : 'Dirección'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Employee Personal QR Modal */}
      {qrEmployee && (
        <div
          className="fixed inset-0 z-50 bg-black/82 backdrop-blur-sm flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
          aria-label={`Código QR de fichaje de ${qrEmployee.name}`}
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#0D121B] border border-amber-400/50 p-6 space-y-4 text-center shadow-2xl">
            <div className="flex items-start justify-between gap-2 text-left">
              <div>
                <p className="text-xs font-bold text-amber-300">QR Oficial de Fichaje Empleado</p>
                <h3 className="text-xl font-bold text-white">{qrEmployee.name}</h3>
                <p className="text-xs text-slate-400">{qrEmployee.role}</p>
              </div>
              <button
                type="button"
                onClick={() => setQrEmployee(null)}
                aria-label="Cerrar modal QR empleado"
                className="min-h-[38px] min-w-[38px] rounded-xl bg-[#06080D] border border-white/10 text-slate-400 hover:text-white flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="bg-white rounded-2xl p-4 inline-flex items-center justify-center shadow-inner">
              <RealQrCode
                value={buildStaffQrPayload(qrEmployee.id, qrEmployee.name)}
                size={200}
                label={`QR oficial de fichaje de ${qrEmployee.name}`}
              />
            </div>

            <p className="text-[11px] font-mono text-amber-200 bg-[#06080D] border border-white/10 rounded-lg py-1.5 px-3 break-all">
              {buildStaffQrPayload(qrEmployee.id, qrEmployee.name)}
            </p>

            <p className="text-xs text-slate-300 leading-relaxed">
              Escanea este código en el <strong className="text-white">Lector QR</strong> al entrar y
              al salir para registrar automáticamente tu jornada laboral.
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
