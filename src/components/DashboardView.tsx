import React, {useState} from 'react';
import {
  ArrowRight,
  Bell,
  Car,
  FileText,
  GitCompare,
  Radio,
  Receipt,
  Send,
  Wrench,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import {AICoreOrb} from './AICoreOrb';

export const DashboardView: React.FC = () => {
  const {
    t,
    user,
    primaryVehicle,
    dispatchRequests,
    quotes,
    maintenance,
    expenses,
    conversations,
    notifications,
    setView,
    setPendingAiPrompt,
  } = useApp();
  const [quickPrompt, setQuickPrompt] = useState('');

  const vehicleMaintenance = maintenance.filter(
    (m) => !primaryVehicle || m.vehicleId === primaryVehicle.id
  );
  const upcomingMaintenance = vehicleMaintenance.filter((m) => m.status !== 'completed').slice(0, 3);
  const vehicleExpenses = expenses
    .filter((e) => !primaryVehicle || e.vehicleId === primaryVehicle.id)
    .slice(0, 4);
  const totalYearExpenses = expenses.reduce((sum, e) => sum + e.costUah, 0);
  const unreadAlerts = notifications.filter((n) => !n.read).slice(0, 3);
  const activeDispatch = dispatchRequests[0];

  const handleQuickAsk = (e: React.FormEvent) => {
    e.preventDefault();
    if (quickPrompt.trim()) {
      setPendingAiPrompt(quickPrompt.trim());
    }
    setView('ai');
  };

  return (
    <div className="space-y-8">
      {/* Greeting Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/[0.07] pb-6">
        <div className="space-y-1">
          <p className="text-xs font-mono text-sky-400">
            {user ? user.fullName : 'Guest Preview'} · {user?.city || 'Київ'}
          </p>
          <h2 className="text-2xl sm:text-3xl font-display font-semibold text-white">
            {t.dashboard.welcome}
          </h2>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={() => setView('dispatcher')}
            className="liquid-btn-primary inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{t.dashboard.openDispatcher}</span>
          </button>
          <button
            type="button"
            onClick={() => setView('garage')}
            className="liquid-btn-glass inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-medium cursor-pointer whitespace-nowrap"
          >
            <Car className="w-3.5 h-3.5" />
            <span>{t.dashboard.openGarage}</span>
          </button>
        </div>
      </div>

      {/* Primary Vehicle + Quick AI Core Split */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Primary Vehicle Passport */}
        <div className="lg:col-span-7 surface-obsidian rounded-3xl overflow-hidden flex flex-col justify-between">
          {primaryVehicle ? (
            <>
              <div className="relative h-56 sm:h-64">
                <img
                  src={primaryVehicle.photoUrl}
                  alt={`${primaryVehicle.make} ${primaryVehicle.model}`}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#090C12] via-[#090C12]/35 to-transparent" />
                <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <p className="text-xs font-mono text-sky-300">
                      {t.dashboard.primaryVehicle}
                      {primaryVehicle.isDemo ? ` · ${t.common.demoTag}` : ''}
                    </p>
                    <h3 className="mt-1 text-2xl font-display font-semibold text-white">
                      {primaryVehicle.make} {primaryVehicle.model}
                    </h3>
                  </div>
                  <div className="text-right">
                    <div className="text-xs text-slate-400">{primaryVehicle.year} · {primaryVehicle.trim}</div>
                    <div className="font-mono text-lg font-semibold text-white tabular-nums">
                      {primaryVehicle.mileageKm.toLocaleString('uk-UA')} {t.common.km}
                    </div>
                  </div>
                </div>
              </div>

              <div className="p-6 grid grid-cols-2 sm:grid-cols-4 gap-4 border-t border-white/[0.08] text-xs">
                <div>
                  <span className="text-slate-500">Engine</span>
                  <div className="mt-1 text-slate-200 font-mono">
                    {primaryVehicle.engineVolume} · {primaryVehicle.powerHp} hp
                  </div>
                </div>
                <div>
                  <span className="text-slate-500">Fuel</span>
                  <div className="mt-1 text-slate-200">{primaryVehicle.fuelType}</div>
                </div>
                <div>
                  <span className="text-slate-500">Transmission</span>
                  <div className="mt-1 text-slate-200 truncate">{primaryVehicle.transmission}</div>
                </div>
                <div className="flex items-end justify-start sm:justify-end">
                  <button
                    type="button"
                    onClick={() => setView('garage')}
                    className="text-sky-300 hover:text-white font-medium inline-flex items-center gap-1 cursor-pointer"
                  >
                    <span>Passport</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : (
            <div className="p-8 text-center space-y-3">
              <p className="text-sm text-slate-400">No vehicle added yet.</p>
              <button
                type="button"
                onClick={() => setView('garage')}
                className="liquid-btn-primary px-5 py-2.5 rounded-xl text-xs font-medium cursor-pointer"
              >
                {t.nav.garage}
              </button>
            </div>
          )}
        </div>

        {/* Quick AI Core Launcher */}
        <div className="lg:col-span-5 liquid-glass rounded-3xl p-6 flex flex-col justify-between space-y-5">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-white">{t.dashboard.quickAi}</span>
            <button
              type="button"
              onClick={() => setView('ai')}
              className="text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              Full Core
            </button>
          </div>

          <AICoreOrb state="idle" size="sm" label={t.ai.ready} />

          <form onSubmit={handleQuickAsk} className="flex items-center gap-2 rounded-xl bg-[#05080F] border border-white/10 p-1.5">
            <input
              type="text"
              value={quickPrompt}
              onChange={(e) => setQuickPrompt(e.target.value)}
              placeholder={t.hero.aiPromptPlaceholder}
              className="flex-1 bg-transparent px-3 py-2 text-xs text-white placeholder:text-slate-500 focus:outline-none min-w-0"
            />
            <button
              type="submit"
              className="liquid-btn-primary p-2 rounded-lg cursor-pointer"
              aria-label={t.ai.send}
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setView('compare')}
              className="liquid-btn-glass py-2.5 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <GitCompare className="w-3.5 h-3.5 text-sky-300" />
              <span className="truncate">{t.dashboard.openCompare}</span>
            </button>
            <button
              type="button"
              onClick={() => setView('documents')}
              className="liquid-btn-glass py-2.5 px-3 rounded-xl text-xs font-medium flex items-center justify-center gap-2 cursor-pointer"
            >
              <FileText className="w-3.5 h-3.5 text-sky-300" />
              <span className="truncate">{t.dashboard.openDocuments}</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip (Full-Width Clean Row) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <button
          type="button"
          onClick={() => setView('dispatcher')}
          className="surface-obsidian rounded-2xl p-5 text-left hover:border-white/20 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">{t.dashboard.activeRequests}</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white tabular-nums">
            {dispatchRequests.length}
          </div>
          <div className="mt-1 text-xs font-mono text-sky-300">
            {quotes.length} quotes received
          </div>
        </button>

        <button
          type="button"
          onClick={() => setView('maintenance')}
          className="surface-obsidian rounded-2xl p-5 text-left hover:border-white/20 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">{t.dashboard.nextMaintenance}</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white tabular-nums">
            {upcomingMaintenance[0]
              ? `${upcomingMaintenance[0].dueMileageKm.toLocaleString('uk-UA')} ${t.common.km}`
              : '—'}
          </div>
          <div className="mt-1 text-xs text-amber-300 truncate">
            {upcomingMaintenance[0]?.title || 'All up to date'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setView('expenses')}
          className="surface-obsidian rounded-2xl p-5 text-left hover:border-white/20 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">{t.dashboard.recentExpenses}</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white tabular-nums">
            {totalYearExpenses.toLocaleString('uk-UA')} {t.common.uah}
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400">
            {expenses.length} records · {t.common.demoTag}
          </div>
        </button>

        <button
          type="button"
          onClick={() => setView('notifications')}
          className="surface-obsidian rounded-2xl p-5 text-left hover:border-white/20 transition-colors cursor-pointer"
        >
          <div className="text-xs text-slate-400">{t.nav.notifications}</div>
          <div className="mt-2 text-2xl font-display font-semibold text-white tabular-nums">
            {unreadAlerts.length}
          </div>
          <div className="mt-1 text-xs text-sky-300 truncate">
            {unreadAlerts[0]?.title || 'No unread alerts'}
          </div>
        </button>
      </div>

      {/* Operational Grids: Active Dispatch + Maintenance / Recent Expenses + AI History */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Active Dispatcher & Repair Oversight */}
        <div className="lg:col-span-7 surface-obsidian rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <h3 className="text-base font-display font-semibold text-white">
              {t.dashboard.repairStatus}
            </h3>
            <button
              type="button"
              onClick={() => setView('dispatcher')}
              className="text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              {t.nav.dispatcher}
            </button>
          </div>

          {activeDispatch ? (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-400">
                <span>
                  {activeDispatch.isDemo ? `${t.common.demoTag} · ` : ''}
                  {activeDispatch.locationCity} · {activeDispatch.createdAt}
                </span>
                <span className="text-sky-300">Step: {activeDispatch.currentStep}</span>
              </div>
              <p className="text-sm text-slate-200 leading-relaxed">{activeDispatch.symptom}</p>
              {activeDispatch.extraEstimate && activeDispatch.extraEstimate.status === 'pending_owner' && (
                <div className="rounded-2xl bg-amber-950/40 border border-amber-500/30 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs">
                    <div className="font-semibold text-amber-200">{t.common.ownerApprovalRequired}</div>
                    <div className="mt-0.5 text-amber-100/80">
                      {activeDispatch.extraEstimate.title} (+{activeDispatch.extraEstimate.additionalCostUah.toLocaleString('uk-UA')} {t.common.uah})
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setView('dispatcher')}
                    className="liquid-btn-glass px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap cursor-pointer"
                  >
                    Review
                  </button>
                </div>
              )}
              <div className="flex flex-wrap gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setView('compare')}
                  className="liquid-btn-primary px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                >
                  {t.dashboard.openCompare} ({quotes.filter((q) => q.requestId === activeDispatch.id).length})
                </button>
                <button
                  type="button"
                  onClick={() => setView('dispatcher')}
                  className="liquid-btn-glass px-4 py-2 rounded-xl text-xs font-medium cursor-pointer"
                >
                  Open Timeline
                </button>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-400">No active dispatch requests.</p>
          )}
        </div>

        {/* Upcoming Maintenance & Alerts */}
        <div className="lg:col-span-5 surface-obsidian rounded-3xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
            <h3 className="text-base font-display font-semibold text-white">
              {t.dashboard.nextMaintenance}
            </h3>
            <button
              type="button"
              onClick={() => setView('maintenance')}
              className="text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              {t.nav.maintenance}
            </button>
          </div>

          <div className="divide-y divide-white/[0.07]">
            {upcomingMaintenance.map((m) => (
              <div key={m.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <div className="text-sm font-medium text-white truncate">{m.title}</div>
                  <div className="mt-1 text-xs text-slate-400">
                    {m.recommendationSource === 'oem_schedule' ? 'OEM Factory' : 'AI Approximate'} · {m.dueDate}
                  </div>
                </div>
                <div className="text-xs font-mono text-sky-300 tabular-nums shrink-0">
                  {m.dueMileageKm.toLocaleString('uk-UA')} {t.common.km}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Bottom Row: Expenses + AI Interaction History + Notifications */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-6 surface-obsidian rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Receipt className="w-4 h-4 text-sky-400" />
              <span>{t.dashboard.recentExpenses}</span>
            </h3>
            <button
              type="button"
              onClick={() => setView('expenses')}
              className="text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              All
            </button>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {vehicleExpenses.map((exp) => (
              <div key={exp.id} className="py-3 flex items-center justify-between gap-4 text-sm">
                <div className="min-w-0">
                  <div className="text-slate-100 truncate">{exp.workType}</div>
                  <div className="text-xs text-slate-500">
                    {exp.date} · {exp.serviceCenter}
                  </div>
                </div>
                <span className="font-mono text-sm text-white tabular-nums shrink-0">
                  {exp.costUah.toLocaleString('uk-UA')} {t.common.uah}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-6 surface-obsidian rounded-3xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-white/[0.08] pb-3">
            <h3 className="text-sm font-semibold text-white flex items-center gap-2">
              <Bell className="w-4 h-4 text-sky-400" />
              <span>{t.dashboard.aiHistory} & Alerts</span>
            </h3>
            <button
              type="button"
              onClick={() => setView('ai')}
              className="text-xs text-sky-300 hover:text-white cursor-pointer"
            >
              Open AI
            </button>
          </div>
          <div className="divide-y divide-white/[0.06]">
            {conversations.slice(0, 2).map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setView('ai')}
                className="w-full py-3 text-left flex items-center justify-between gap-4 hover:bg-white/[0.02] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm text-white truncate">{c.title}</div>
                  <div className="text-xs text-slate-500">
                    {c.messages.length} messages · {c.updatedAt}
                  </div>
                </div>
                <Wrench className="w-4 h-4 text-slate-500 shrink-0" />
              </button>
            ))}
            {unreadAlerts.slice(0, 2).map((al) => (
              <button
                key={al.id}
                type="button"
                onClick={() => setView(al.targetView || 'notifications')}
                className="w-full py-3 text-left flex items-center justify-between gap-4 hover:bg-white/[0.02] cursor-pointer"
              >
                <div className="min-w-0">
                  <div className="text-sm text-sky-200 truncate">{al.title}</div>
                  <div className="text-xs text-slate-400 truncate">{al.body}</div>
                </div>
                <span className="text-xs font-mono text-slate-500 shrink-0">{al.timestamp}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
