import React from 'react';
import { useBMS } from '../context/BMSContext';
import {
  Bluetooth,
  BluetoothOff,
  Volume2,
  VolumeX,
  Sliders,
  AlertTriangle,
  Radio,
  ShieldCheck,
  Pause,
  Play,
  Home,
  Usb,
} from 'lucide-react';

export const Header: React.FC = () => {
  const {
    state,
    params,
    activeBrand,
    simPaused,
    setSimPaused,
    isSimulatorDrawerOpen,
    setIsSimulatorDrawerOpen,
    setIsDeviceModalOpen,
    toggleBuzzer,
    returnToHome,
  } = useBMS();

  const isConnected = state.connectionStatus === 'connected';
  const hasCriticalAlarms = state.activeAlarms.some((a) => a.severity === 'critical');
  const isHvEv = params.cellCount >= 80;
  const packEnergyKwh = ((state.voltage * params.totalCapacityAh) / 1000).toFixed(1);

  const isUsbLink = state.deviceInfo.protocol.startsWith('USB-');
  const linkLabel = isUsbLink
    ? state.deviceInfo.protocol
    : state.deviceInfo.protocol.includes('CAN')
    ? 'CAN Linked'
    : state.deviceInfo.protocol === 'RS485'
    ? 'RS485 Linked'
    : state.deviceInfo.protocol === 'UART'
    ? 'UART Linked'
    : 'BLE Linked';

  return (
    <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800 text-slate-100">
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-2.5 flex items-center justify-between gap-3">
        {/* Veeratech Brand Lockup & Active BMS Platform */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={returnToHome}
            title="Return to Veeratech Home Setup"
            className="flex items-center gap-2.5 min-w-0 text-left group focus:outline-none"
          >
            <div className="w-9 h-9 rounded-lg bg-cyan-600 group-hover:bg-cyan-500 transition-colors flex items-center justify-center text-white font-black tracking-tight text-sm select-none shrink-0 border border-cyan-400/30">
              VT
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-extrabold text-sm sm:text-base tracking-wide text-white whitespace-nowrap">
                  VEERATECH
                </span>
                <span className="text-slate-600 hidden sm:inline">·</span>
                <span className="text-xs font-mono font-semibold text-cyan-300 truncate hidden sm:inline">
                  {activeBrand.shortName}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono truncate">
                {params.chemistry} {params.cellCount}S{isHvEv ? ' HV EV' : ''} &middot; {state.deviceInfo.protocol} &middot; {state.deviceInfo.topology}
              </p>
            </div>
          </button>
        </div>

        {/* Central Telemetry & Protection State */}
        <div className="hidden lg:flex items-center gap-3 shrink-0">
          {hasCriticalAlarms ? (
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-red-500/15 border border-red-500/40 text-red-400 text-xs font-semibold">
              <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0" />
              <span className="whitespace-nowrap">{state.activeAlarms.length} PROTECTION TRIP</span>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 text-emerald-400 text-xs font-medium whitespace-nowrap">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              <span>Nominal &middot; {state.deviceInfo.switchArchitecture}</span>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-xs font-mono tabular-nums text-slate-300 px-2.5 py-1 rounded-md bg-slate-800/80 border border-slate-700 whitespace-nowrap">
            <Radio className="w-3 h-3 text-cyan-400 shrink-0" />
            <span>
              {Math.round(state.voltage)}V / {params.totalCapacityAh}Ah
              {isHvEv ? ` · ${packEnergyKwh} kWh` : ''}
            </span>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {/* Return to Home Setup */}
          <button
            type="button"
            onClick={returnToHome}
            aria-label="Home Configuration"
            title="Return to Veeratech Home Page to change BMS or Battery configuration"
            className="px-2 sm:px-2.5 py-1.5 rounded-lg border border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0"
          >
            <Home className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="hidden md:inline">Home Setup</span>
          </button>

          {/* Manual Input Mode / Auto Simulation Toggle */}
          <button
            type="button"
            onClick={() => setSimPaused((p) => !p)}
            aria-label={simPaused ? 'Switch to Auto Simulation' : 'Switch to Manual Input Mode'}
            title={simPaused ? 'Manual Input Mode active (click to enable live auto-simulation)' : 'Auto-Simulation running (click to switch to Manual Input Mode)'}
            className={`p-1.5 sm:px-2.5 sm:py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              simPaused
                ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-amber-500/15 border-amber-500/40 text-amber-300 hover:bg-amber-500/25'
            }`}
          >
            {simPaused ? <Play className="w-3.5 h-3.5 text-emerald-400 shrink-0" /> : <Pause className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
            <span className="hidden sm:inline">{simPaused ? 'Manual Mode' : 'Auto Sim'}</span>
          </button>

          {/* Buzzer Sound Toggle */}
          <button
            type="button"
            onClick={toggleBuzzer}
            aria-label={state.buzzerEnabled ? 'Mute BMS Buzzer' : 'Enable BMS Buzzer'}
            title={state.buzzerEnabled ? 'BMS Buzzer Active (Click to Mute)' : 'BMS Buzzer Muted (Click to Unmute)'}
            className={`p-1.5 sm:p-2 rounded-lg border text-xs transition-colors shrink-0 ${
              state.buzzerEnabled
                ? 'bg-slate-800 border-slate-700 text-slate-300 hover:text-white hover:bg-slate-700'
                : 'bg-slate-800/50 border-slate-800 text-slate-500 hover:text-slate-400'
            }`}
          >
            {state.buzzerEnabled ? <Volume2 className="w-4 h-4 text-emerald-400" /> : <VolumeX className="w-4 h-4 text-slate-500" />}
          </button>

          {/* Simulator & Load Drawer Trigger */}
          <button
            type="button"
            onClick={() => setIsSimulatorDrawerOpen(!isSimulatorDrawerOpen)}
            aria-label="Simulation & Load Controls"
            title="Adjust simulated charger current, load, temperature & fault injection"
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-all whitespace-nowrap shrink-0 ${
              isSimulatorDrawerOpen
                ? 'bg-cyan-600 border-cyan-500 text-white'
                : 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700 hover:border-slate-600'
            }`}
          >
            <Sliders className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
            <span className="hidden sm:inline">Sim Controls</span>
          </button>

          {/* BMS Device Connection Button */}
          <button
            type="button"
            onClick={() => setIsDeviceModalOpen(true)}
            aria-label="Bluetooth Device Connection"
            title={isConnected ? `Connected: ${state.deviceInfo.name}` : 'Connect to Smart BMS via BLE / CAN / RS485'}
            className={`px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
              isConnected
                ? 'bg-blue-600/20 border-blue-500/40 text-blue-300 hover:bg-blue-600/30'
                : 'bg-slate-800 border-slate-700 text-slate-400 hover:text-slate-200'
            }`}
          >
            {isConnected ? (
              <>
                {isUsbLink ? (
                  <Usb className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                ) : (
                  <Bluetooth className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                )}
                <span className="hidden sm:inline">{linkLabel}</span>
              </>
            ) : (
              <>
                <BluetoothOff className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                <span>Pair BMS</span>
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
