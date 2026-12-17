import React, {useMemo, useState} from 'react';
import {CheckCircle2, Circle, Plus} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {useApp} from '../context/AppContext';
import type {MaintenanceItem, RepairExpense} from '../types';

export const MaintenanceView: React.FC = () => {
  const {t, vehicles, primaryVehicle, maintenance, addMaintenance, toggleMaintenanceComplete} = useApp();
  const [vehicleId, setVehicleId] = useState(primaryVehicle?.id || 'all');
  const [sourceFilter, setSourceFilter] = useState<'all' | 'oem_schedule' | 'ai_estimate' | 'owner_logged'>('all');
  const [showForm, setShowForm] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<MaintenanceItem['category']>('oil');
  const [dueDate, setDueDate] = useState('2027-03-01');
  const [dueMileageKm, setDueMileageKm] = useState(65000);
  const [notes, setNotes] = useState('');

  const filtered = maintenance.filter((m) => {
    if (vehicleId !== 'all' && m.vehicleId !== vehicleId) return false;
    if (sourceFilter !== 'all' && m.recommendationSource !== sourceFilter) return false;
    return true;
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetVeh = vehicleId === 'all' ? primaryVehicle?.id || vehicles[0]?.id || '' : vehicleId;
    if (!title.trim() || !targetVeh) return;
    addMaintenance({
      vehicleId: targetVeh,
      category,
      title: title.trim(),
      dueDate,
      dueMileageKm,
      status: 'upcoming',
      recommendationSource: 'owner_logged',
      notes: notes.trim() || 'Added manually by vehicle owner.',
      isDemo: false,
    });
    setTitle('');
    setNotes('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">OEM Factory Schedule vs. Approximate AI Guidance</p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.maintenance}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="liquid-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Add Reminder</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <select
          value={vehicleId}
          onChange={(e) => setVehicleId(e.target.value)}
          className="rounded-xl bg-[#090C12] border border-white/12 px-3.5 py-2 text-xs text-white"
        >
          <option value="all">All Vehicles</option>
          {vehicles.map((v) => (
            <option key={v.id} value={v.id}>
              {v.make} {v.model} ({v.mileageKm.toLocaleString('uk-UA')} km)
            </option>
          ))}
        </select>

        <div className="flex flex-wrap gap-1 p-1 rounded-xl bg-white/[0.04] border border-white/[0.08]">
          {(
            [
              ['all', 'All'],
              ['oem_schedule', 'OEM Factory'],
              ['ai_estimate', 'AI Approximate'],
              ['owner_logged', 'Owner Logged'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setSourceFilter(key)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                sourceFilter === key ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <form onSubmit={handleAdd} className="liquid-glass rounded-3xl p-6 space-y-4">
          <h3 className="text-sm font-semibold text-white">Add Custom Maintenance Task</h3>
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title (e.g. Cabin filter)"
              className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as MaintenanceItem['category'])}
              className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 text-white"
            >
              <option value="oil">Oil</option>
              <option value="brakes">Brakes</option>
              <option value="filters">Filters</option>
              <option value="tires">Tires</option>
              <option value="battery">Battery</option>
              <option value="fluids">Fluids</option>
              <option value="inspection">Inspection</option>
            </select>
            <input
              type="number"
              value={dueMileageKm}
              onChange={(e) => setDueMileageKm(Number(e.target.value))}
              className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 font-mono text-white"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 font-mono text-white"
            />
            <input
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Notes or OEM spec"
              className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowForm(false)}
              className="px-4 py-2 text-xs text-slate-400 hover:text-white cursor-pointer"
            >
              {t.common.cancel}
            </button>
            <button
              type="submit"
              className="liquid-btn-primary px-5 py-2 rounded-xl text-xs font-semibold cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Maintenance List */}
      <div className="surface-obsidian rounded-3xl divide-y divide-white/[0.07]">
        {filtered.map((item) => {
          const car = vehicles.find((v) => v.id === item.vehicleId);
          return (
            <div key={item.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <button
                  type="button"
                  onClick={() => toggleMaintenanceComplete(item.id)}
                  className="mt-0.5 text-slate-400 hover:text-sky-300 cursor-pointer"
                  aria-label="Toggle completed"
                >
                  {item.status === 'completed' ? (
                    <CheckCircle2 className="w-5 h-5 text-sky-400" />
                  ) : (
                    <Circle className="w-5 h-5" />
                  )}
                </button>
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                    <span
                      className={
                        item.recommendationSource === 'oem_schedule'
                          ? 'text-sky-300'
                          : item.recommendationSource === 'ai_estimate'
                            ? 'text-amber-300'
                            : 'text-slate-400'
                      }
                    >
                      {item.recommendationSource === 'oem_schedule'
                        ? 'OEM Factory Schedule'
                        : item.recommendationSource === 'ai_estimate'
                          ? 'AI Approximate Estimate'
                          : 'Owner Logged'}
                    </span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">{car ? `${car.make} ${car.model}` : ''}</span>
                    <span className="text-slate-600">·</span>
                    <span className="text-slate-400">{item.category}</span>
                  </div>
                  <div
                    className={`text-sm font-semibold ${
                      item.status === 'completed' ? 'line-through text-slate-500' : 'text-white'
                    }`}
                  >
                    {item.title}
                  </div>
                  <p className="text-xs text-slate-400">{item.notes}</p>
                </div>
              </div>

              <div className="sm:text-right shrink-0 pl-8 sm:pl-0">
                <div className="font-mono text-sm text-white tabular-nums">
                  {item.dueMileageKm.toLocaleString('uk-UA')} {t.common.km}
                </div>
                <div className="text-xs font-mono text-slate-400">{item.dueDate}</div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const ExpensesView: React.FC = () => {
  const {t, vehicles, primaryVehicle, expenses, addExpense} = useApp();
  const [vehicleFilter, setVehicleFilter] = useState('all');
  const [showForm, setShowForm] = useState(false);

  const [serviceCenter, setServiceCenter] = useState('');
  const [workType, setWorkType] = useState('');
  const [partsUsed, setPartsUsed] = useState('');
  const [costUah, setCostUah] = useState(3500);
  const [category, setCategory] = useState<RepairExpense['category']>('maintenance');
  const [warrantyInfo, setWarrantyInfo] = useState('');

  const filtered = expenses.filter((e) => vehicleFilter === 'all' || e.vehicleId === vehicleFilter);
  const totalYear = filtered.reduce((sum, e) => sum + e.costUah, 0);
  const avgService = filtered.length > 0 ? Math.round(totalYear / filtered.length) : 0;

  const chartData = useMemo(() => {
    const byMonth = new Map<string, number>();
    for (const exp of filtered) {
      const month = exp.date.slice(0, 7);
      byMonth.set(month, (byMonth.get(month) || 0) + exp.costUah);
    }
    return Array.from(byMonth.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([month, amount]) => ({month, amount}));
  }, [filtered]);

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    const targetVeh = vehicleFilter === 'all' ? primaryVehicle?.id || vehicles[0]?.id || '' : vehicleFilter;
    if (!workType.trim() || !targetVeh) return;
    addExpense({
      vehicleId: targetVeh,
      date: new Date().toISOString().slice(0, 10),
      serviceCenter: serviceCenter.trim() || 'Manual Entry',
      workType: workType.trim(),
      partsUsed: partsUsed.trim() || '—',
      costUah: Number(costUah) || 0,
      category,
      warrantyInfo: warrantyInfo.trim() || undefined,
      isDemo: false,
    });
    setServiceCenter('');
    setWorkType('');
    setPartsUsed('');
    setWarrantyInfo('');
    setShowForm(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">Ownership Cost Ledger</p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.nav.expenses}
          </h2>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <select
            value={vehicleFilter}
            onChange={(e) => setVehicleFilter(e.target.value)}
            className="rounded-xl bg-[#090C12] border border-white/12 px-3.5 py-2 text-xs text-white"
          >
            <option value="all">All Vehicles</option>
            {vehicles.map((v) => (
              <option key={v.id} value={v.id}>
                {v.make} {v.model}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setShowForm((v) => !v)}
            className="liquid-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-semibold cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Log Repair / Expense</span>
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="surface-obsidian rounded-2xl p-5">
          <div className="text-xs text-slate-400">Total Logged Spending (12M)</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white font-mono tabular-nums">
            {totalYear.toLocaleString('uk-UA')} {t.common.uah}
          </div>
        </div>
        <div className="surface-obsidian rounded-2xl p-5">
          <div className="text-xs text-slate-400">Average Service Visit</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white font-mono tabular-nums">
            {avgService.toLocaleString('uk-UA')} {t.common.uah}
          </div>
        </div>
        <div className="surface-obsidian rounded-2xl p-5">
          <div className="text-xs text-slate-400">Recorded Invoices</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white font-mono tabular-nums">
            {filtered.length}
          </div>
        </div>
      </div>

      {/* Add Expense Form */}
      {showForm && (
        <form onSubmit={handleAdd} className="liquid-glass rounded-3xl p-6 space-y-4 text-xs">
          <h3 className="text-sm font-semibold text-white">Add Repair Record</h3>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <input
              required
              value={workType}
              onChange={(e) => setWorkType(e.target.value)}
              placeholder="Work description *"
              className="sm:col-span-2 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
            />
            <input
              type="number"
              required
              min={0}
              value={costUah}
              onChange={(e) => setCostUah(Number(e.target.value))}
              placeholder="Cost (UAH)"
              className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 font-mono text-white"
            />
            <input
              value={serviceCenter}
              onChange={(e) => setServiceCenter(e.target.value)}
              placeholder="Service center name"
              className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
            />
            <input
              value={partsUsed}
              onChange={(e) => setPartsUsed(e.target.value)}
              placeholder="Parts used"
              className="rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
            />
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as RepairExpense['category'])}
              className="rounded-xl bg-[#060910] border border-white/12 px-3 py-2.5 text-white"
            >
              <option value="maintenance">Maintenance</option>
              <option value="repair">Repair</option>
              <option value="parts">Parts</option>
              <option value="diagnostics">Diagnostics</option>
              <option value="tires">Tires</option>
            </select>
          </div>
          <div className="flex justify-between items-center gap-3">
            <input
              value={warrantyInfo}
              onChange={(e) => setWarrantyInfo(e.target.value)}
              placeholder="Warranty note (optional)"
              className="flex-1 rounded-xl bg-[#060910] border border-white/12 px-3.5 py-2.5 text-white"
            />
            <button
              type="submit"
              className="liquid-btn-primary px-5 py-2.5 rounded-xl font-semibold cursor-pointer"
            >
              {t.common.save}
            </button>
          </div>
        </form>
      )}

      {/* Recharts Expense Breakdown */}
      <div className="surface-obsidian rounded-3xl p-6 space-y-4">
        <h3 className="text-sm font-semibold text-white">Monthly Maintenance & Repair Spend ({t.common.uah})</h3>
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.06)" />
              <XAxis dataKey="month" stroke="#94a3b8" fontSize={12} />
              <YAxis stroke="#94a3b8" fontSize={12} />
              <Tooltip
                contentStyle={{
                  backgroundColor: '#090C12',
                  borderColor: 'rgba(255,255,255,0.12)',
                  borderRadius: 12,
                  fontSize: 12,
                }}
              />
              <Bar dataKey="amount" fill="#38BDF8" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Ledger Table */}
      <div className="surface-obsidian rounded-3xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[680px]">
            <thead>
              <tr className="border-b border-white/[0.08] text-xs text-slate-400">
                <th className="p-4 font-medium">Date</th>
                <th className="p-4 font-medium">Service Center & Work</th>
                <th className="p-4 font-medium">Parts & Warranty</th>
                <th className="p-4 font-medium text-right">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06] text-sm">
              {filtered.map((exp) => (
                <tr key={exp.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                    {exp.date}
                  </td>
                  <td className="p-4">
                    <div className="text-white font-medium">{exp.workType}</div>
                    <div className="text-xs text-slate-400">{exp.serviceCenter}</div>
                  </td>
                  <td className="p-4 text-xs text-slate-300">
                    <div>{exp.partsUsed}</div>
                    {exp.warrantyInfo && (
                      <div className="text-slate-500 mt-0.5">Warranty: {exp.warrantyInfo}</div>
                    )}
                  </td>
                  <td className="p-4 text-right font-mono font-semibold text-white tabular-nums whitespace-nowrap">
                    {exp.costUah.toLocaleString('uk-UA')} {t.common.uah}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
