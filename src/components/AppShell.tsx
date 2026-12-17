import React, {useState} from 'react';
import {
  Bell,
  Building2,
  Car,
  FileText,
  GitCompare,
  LayoutDashboard,
  LogOut,
  MapPin,
  Menu,
  Package,
  Radio,
  Receipt,
  Shield,
  Sparkles,
  Wrench,
  X,
} from 'lucide-react';
import {useApp} from '../context/AppContext';
import type {AppView, Language} from '../types';
import {BrandMark} from './BrandMark';
import {PWAInstallButton} from './PWAControls';

const LANGUAGES: Array<{code: Language; label: string}> = [
  {code: 'uk', label: 'UA'},
  {code: 'ru', label: 'RU'},
  {code: 'de', label: 'DE'},
  {code: 'en', label: 'EN'},
];

export const AppShell: React.FC<{children: React.ReactNode}> = ({children}) => {
  const {view, setView, t, language, setLanguage, user, isDemoSession, isLiveSupabase, logout, notifications} = useApp();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const unreadCount = notifications.filter((n) => !n.read).length;

  const primaryNav: Array<{id: AppView; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {id: 'garage', label: t.nav.garage, icon: Car},
    {id: 'ai', label: t.nav.ai, icon: Sparkles},
    {id: 'dispatcher', label: t.nav.dispatcher, icon: Radio},
    {id: 'compare', label: t.nav.compare, icon: GitCompare},
    {id: 'services', label: t.nav.services, icon: MapPin},
    {id: 'maintenance', label: t.nav.maintenance, icon: Wrench},
    {id: 'expenses', label: t.nav.expenses, icon: Receipt},
    {id: 'parts', label: t.nav.parts, icon: Package},
    {id: 'documents', label: t.nav.documents, icon: FileText},
    {id: 'notifications', label: t.nav.notifications, icon: Bell},
  ];

  const portalNav: Array<{id: AppView; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'partner', label: t.nav.partner, icon: Building2},
    {id: 'admin', label: t.nav.admin, icon: Shield},
  ];

  const mobileTabs: Array<{id: AppView; label: string; icon: React.ComponentType<{className?: string}>}> = [
    {id: 'dashboard', label: t.nav.dashboard, icon: LayoutDashboard},
    {id: 'garage', label: t.nav.garage, icon: Car},
    {id: 'ai', label: 'AI Core', icon: Sparkles},
    {id: 'dispatcher', label: 'Dispatch', icon: Radio},
  ];

  const handleNavigate = (target: AppView) => {
    setView(target);
    setDrawerOpen(false);
    window.scrollTo({top: 0, behavior: 'smooth'});
  };

  const activeTitle =
    [...primaryNav, ...portalNav].find((item) => item.id === view)?.label || t.nav.dashboard;

  return (
    <div className="min-h-screen bg-[#04060A] text-slate-100 flex">
      {/* DESKTOP SIDEBAR */}
      <aside className="hidden lg:flex lg:flex-col lg:w-64 lg:fixed lg:inset-y-0 border-r border-white/[0.07] bg-[#070A10]/95 backdrop-blur-xl z-30">
        <div className="h-16 px-5 flex items-center justify-between border-b border-white/[0.07]">
          <BrandMark onClick={() => handleNavigate('landing')} size="sm" />
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {primaryNav.map((item) => {
            const Icon = item.icon;
            const active = view === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-white/[0.1] text-white border border-sky-400/30'
                    : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                }`}
              >
                <span className="flex items-center gap-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-300' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.id === 'notifications' && unreadCount > 0 && (
                  <span className="text-xs font-mono text-sky-300 tabular-nums">{unreadCount}</span>
                )}
              </button>
            );
          })}

          <div className="pt-4 mt-4 border-t border-white/[0.07] space-y-1">
            {portalNav.map((item) => {
              const Icon = item.icon;
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? 'bg-white/[0.1] text-white border border-sky-400/30'
                      : 'text-slate-400 hover:text-white hover:bg-white/[0.04] border border-transparent'
                  }`}
                >
                  <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-sky-300' : 'text-slate-500'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        </nav>

        <div className="p-4 border-t border-white/[0.07] space-y-3">
          <PWAInstallButton label={t.common.installApp} />
          <div className="flex items-center justify-between gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.07]">
            {LANGUAGES.map((l) => (
              <button
                key={l.code}
                type="button"
                onClick={() => setLanguage(l.code)}
                className={`flex-1 py-1 rounded-lg text-[11px] font-medium cursor-pointer ${
                  language === l.code ? 'bg-white/15 text-white' : 'text-slate-500 hover:text-slate-200'
                }`}
              >
                {l.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between text-xs pt-1">
            <div className="min-w-0">
              <div className="font-medium text-slate-200 truncate">
                {user ? user.fullName : 'Guest Preview'}
              </div>
              <div className="text-slate-500 font-mono truncate">
                {user
                  ? isDemoSession
                    ? 'DEMO Session'
                    : isLiveSupabase
                      ? `Supabase · ${user.role}`
                      : user.role
                  : 'Local Preview'}
              </div>
            </div>
            {user ? (
              <button
                type="button"
                onClick={() => void logout()}
                className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/5 cursor-pointer"
                aria-label={t.nav.signOut}
              >
                <LogOut className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleNavigate('auth')}
                className="text-sky-300 hover:text-white font-medium cursor-pointer whitespace-nowrap"
              >
                {t.nav.signIn}
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* MAIN VIEWPORT */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Compact Top Bar (Mobile 52px / Desktop 64px) */}
        <header className="sticky top-0 z-20 h-[52px] lg:h-16 border-b border-white/[0.07] bg-[#04060A]/85 backdrop-blur-xl px-4 sm:px-8 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="lg:hidden min-h-[44px] min-w-[44px] -ml-2 flex items-center justify-center text-slate-300 hover:text-white cursor-pointer"
              aria-label="Open menu"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-display font-semibold text-white truncate">
              {activeTitle}
            </h1>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('notifications')}
              className="relative min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl text-slate-300 hover:text-white hover:bg-white/[0.06] transition-colors cursor-pointer"
              aria-label={t.nav.notifications}
            >
              <Bell className="w-4 h-4" />
              {unreadCount > 0 && (
                <span className="ml-1 text-[11px] font-mono text-sky-300 tabular-nums">{unreadCount}</span>
              )}
            </button>
            <button
              type="button"
              onClick={() => handleNavigate('ai')}
              className="liquid-btn-primary px-3.5 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer min-h-[40px]"
            >
              {t.nav.ai}
            </button>
          </div>
        </header>

        {/* Scrollable Workspace Content */}
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-8 py-6 sm:py-8 pb-24 lg:pb-12">
          {children}
        </main>
      </div>

      {/* MOBILE BOTTOM NAVIGATION (Thumb-Zone Ergonomics, <=15% Mobile Sticky Cap) */}
      <nav
        aria-label="Mobile navigation"
        className="lg:hidden fixed bottom-0 left-0 right-0 z-30 h-[60px] border-t border-white/[0.09] bg-[#070B12]/92 backdrop-blur-xl grid grid-cols-5 items-center px-1"
      >
        {mobileTabs.map((tab) => {
          const Icon = tab.icon;
          const active = view === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleNavigate(tab.id)}
              className={`min-h-[44px] flex flex-col items-center justify-center gap-1 cursor-pointer ${
                active ? 'text-sky-300' : 'text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[10px] font-medium leading-none truncate max-w-[68px]">
                {tab.label}
              </span>
            </button>
          );
        })}
        <button
          type="button"
          onClick={() => setDrawerOpen(true)}
          className="min-h-[44px] flex flex-col items-center justify-center gap-1 text-slate-400 cursor-pointer"
        >
          <Menu className="w-5 h-5" />
          <span className="text-[10px] font-medium leading-none">Menu</span>
        </button>
      </nav>

      {/* MOBILE FULL MODULE DRAWER */}
      {drawerOpen && (
        <div className="lg:hidden fixed inset-0 z-50 flex">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-sm"
            onClick={() => setDrawerOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-[#070B12] border-r border-white/10 flex flex-col h-full">
            <div className="h-14 px-5 flex items-center justify-between border-b border-white/[0.08]">
              <BrandMark onClick={() => handleNavigate('landing')} size="sm" />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white cursor-pointer"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-3 space-y-1">
              {[...primaryNav, ...portalNav].map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleNavigate(item.id)}
                    className={`w-full min-h-[44px] flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium cursor-pointer ${
                      active ? 'bg-white/10 text-white' : 'text-slate-300'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-sky-300' : 'text-slate-500'}`} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="p-4 border-t border-white/[0.08] space-y-3">
              <PWAInstallButton label={t.common.installApp} />
              <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-white/[0.04]">
                {LANGUAGES.map((l) => (
                  <button
                    key={l.code}
                    type="button"
                    onClick={() => setLanguage(l.code)}
                    className={`py-1.5 rounded-lg text-xs font-medium cursor-pointer ${
                      language === l.code ? 'bg-white/15 text-white' : 'text-slate-400'
                    }`}
                  >
                    {l.label}
                  </button>
                ))}
              </div>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => handleNavigate('landing')}
                  className="text-slate-400 hover:text-white cursor-pointer"
                >
                  {t.nav.backToSite}
                </button>
                {user ? (
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="text-rose-300 hover:text-rose-200 cursor-pointer"
                  >
                    {t.nav.signOut}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleNavigate('auth')}
                    className="text-sky-300 hover:text-white cursor-pointer"
                  >
                    {t.nav.signIn}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
