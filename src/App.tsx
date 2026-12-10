import React from 'react';
import { BMSProvider, useBMS } from './context/BMSContext';
import { HomePage } from './components/HomePage';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { DashboardView } from './components/DashboardView';
import { CellsView } from './components/CellsView';
import { ProtectionsView } from './components/ProtectionsView';
import { SettingsView } from './components/SettingsView';
import { HistoryChartsView } from './components/HistoryChartsView';
import { LogsAndDeviceView } from './components/LogsAndDeviceView';
import { SimulatorControls } from './components/SimulatorControls';
import { DeviceModal } from './components/DeviceModal';

const MainContent: React.FC = () => {
  const { isConfigured, selectedTab, state, params, simPaused, activeBrand } = useBMS();

  if (!isConfigured) {
    return <HomePage />;
  }

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-600 selection:text-white">
      {/* Top Fixed Header */}
      <Header />

      {/* Primary Navigation Tabs */}
      <Navigation />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 pb-20">
        {selectedTab === 'dashboard' && <DashboardView />}
        {selectedTab === 'cells' && <CellsView />}
        {selectedTab === 'protections' && <ProtectionsView />}
        {selectedTab === 'parameters' && <SettingsView />}
        {selectedTab === 'graphs' && <HistoryChartsView />}
        {selectedTab === 'logs' && <LogsAndDeviceView />}
      </main>

      {/* Bottom Status / Footer Bar */}
      <footer className="bg-slate-900 border-t border-slate-800 py-3 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono text-slate-300">
            <span className="font-bold text-cyan-400">VEERATECH</span>
            <span>&middot;</span>
            <span>
              {activeBrand.shortName} &middot; {params.chemistry} {params.cellCount}S &middot; {state.deviceInfo.serialNumber}
            </span>
          </div>

          <div className="flex items-center gap-4 text-[11px] font-mono">
            <span>
              Mode: <strong className={simPaused ? 'text-emerald-400' : 'text-amber-400'}>
                {simPaused ? 'Manual Input' : 'Auto Sim (1.0 Hz)'}
              </strong>
            </span>
            <span>Link: <strong className="text-cyan-400">{state.deviceInfo.protocol}</strong></span>
            <span>{state.deviceInfo.switchArchitecture}: <strong className={state.chargeMosOn && state.dischargeMosOn ? 'text-emerald-400' : 'text-amber-400'}>
              {state.chargeMosOn && state.dischargeMosOn ? 'ACTIVE (DUAL)' : 'INTERLOCKED'}
            </strong></span>
          </div>
        </div>
      </footer>

      {/* Floating / Slide-out Simulator Workbench */}
      <SimulatorControls />

      {/* Bluetooth Device Scanner Modal */}
      <DeviceModal />
    </div>
  );
};

export default function App() {
  return (
    <BMSProvider>
      <MainContent />
    </BMSProvider>
  );
}
