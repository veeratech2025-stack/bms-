import React from 'react';
import { useBMS } from '../context/BMSContext';
import {
  Home,
  LayoutDashboard,
  BatteryCharging,
  ShieldAlert,
  SlidersHorizontal,
  LineChart,
  FileText
} from 'lucide-react';

interface TabItem {
  id: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badgeCount?: number;
}

export const Navigation: React.FC = () => {
  const { selectedTab, setSelectedTab, state, returnToHome } = useBMS();

  const tabs: TabItem[] = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'cells',
      label: 'Cell Details',
      icon: BatteryCharging,
      badgeCount: state.balancingCells.filter(Boolean).length || undefined,
    },
    {
      id: 'protections',
      label: 'Protections',
      icon: ShieldAlert,
      badgeCount: state.activeAlarms.length || undefined,
    },
    {
      id: 'parameters',
      label: 'Parameters',
      icon: SlidersHorizontal,
    },
    {
      id: 'graphs',
      label: 'Telemetry',
      icon: LineChart,
    },
    {
      id: 'logs',
      label: 'Logs & Device',
      icon: FileText,
    },
  ];

  return (
    <nav className="bg-slate-900 border-b border-slate-800 sticky top-[57px] z-20">
      <div className="max-w-7xl mx-auto px-2 sm:px-6">
        <div className="flex items-center space-x-1 sm:space-x-2 overflow-x-auto py-2 scrollbar-none">
          <button
            type="button"
            onClick={returnToHome}
            className="flex items-center gap-2 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 text-slate-300 hover:text-white hover:bg-slate-800/80 border border-slate-800 transition-colors"
          >
            <Home className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Home</span>
          </button>

          <div className="w-px h-5 bg-slate-800 shrink-0" aria-hidden="true" />

          {tabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = selectedTab === tab.id;
            const isAlertTab = tab.id === 'protections' && (tab.badgeCount ?? 0) > 0;

            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setSelectedTab(tab.id)}
                className={`relative flex items-center gap-2 px-3 sm:px-4 py-2 rounded-lg text-xs sm:text-sm font-medium whitespace-nowrap shrink-0 transition-all select-none ${
                  isActive
                    ? 'bg-cyan-500/15 text-cyan-300 border border-cyan-500/35 font-semibold'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 border border-transparent'
                }`}
              >
                <Icon
                  className={`w-4 h-4 shrink-0 ${
                    isActive ? 'text-cyan-400' : 'text-slate-400'
                  }`}
                />
                <span>{tab.label}</span>

                {tab.badgeCount !== undefined && tab.badgeCount > 0 && (
                  <span
                    className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                      isAlertTab
                        ? 'bg-red-500 text-white'
                        : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                    }`}
                  >
                    {tab.badgeCount}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>
    </nav>
  );
};
