import React from 'react';
import { useBMS } from '../context/BMSContext';
import { computeCellStats, estimateTimeToFullOrEmpty, getDeltaSeverity } from '../utils/bms-math';
import { ManualInputPanel } from './ManualInputPanel';
import {
  Zap,
  TrendingDown,
  TrendingUp,
  Clock,
  RotateCw,
  Heart,
  Thermometer,
  Shield,
  Layers,
  ArrowRight,
  Flame,
  Scale,
  Power
} from 'lucide-react';

export const DashboardView: React.FC = () => {
  const {
    state,
    params,
    toggleChargeMos,
    toggleDischargeMos,
    toggleBalanceMos,
    toggleHeatingMos,
    setSelectedTab,
  } = useBMS();

  const stats = computeCellStats(state.cellVoltages);
  const timeEst = estimateTimeToFullOrEmpty(state.remainingCapacityAh, params.totalCapacityAh, state.current);
  const deltaSeverity = getDeltaSeverity(stats.deltaMilliVolts);

  // SVG Gauge calculations
  const strokeWidth = 12;
  const radius = 95;
  const circumference = 2 * Math.PI * radius;
  // We use a 240 degree arc (gap at bottom)
  const arcLength = circumference * 0.75;
  const strokeDashoffset = arcLength - (arcLength * Math.min(100, Math.max(0, state.soc))) / 100;

  const isCharging = state.current > 0.3;
  const isDischarging = state.current < -0.3;

  return (
    <div className="space-y-6">
      {/* Active Protection Alert Banner (if any) */}
      {state.activeAlarms.length > 0 && (
        <div className="bg-red-950/40 border border-red-500/50 rounded-xl p-3 sm:p-4 flex items-center justify-between gap-3 text-red-200">
          <div className="flex items-center gap-3">
            <span className="relative flex h-3 w-3">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-red-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-red-500"></span>
            </span>
            <div>
              <p className="font-semibold text-sm text-red-300">
                {state.activeAlarms.length} Protection Alarm{state.activeAlarms.length > 1 ? 's' : ''} Active: {state.activeAlarms[0].title}
              </p>
              <p className="text-xs text-red-400 font-mono">
                {state.activeAlarms[0].description}
              </p>
            </div>
          </div>
          <button
            onClick={() => setSelectedTab('protections')}
            className="px-3 py-1.5 text-xs font-semibold bg-red-600 hover:bg-red-500 text-white rounded-lg transition-colors flex items-center gap-1 shrink-0"
          >
            <span>Review</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Manual BMS Data Input Form (User enters values and clicks Enter) */}
      <ManualInputPanel />

      {/* Main Grid: Arc Gauge & Core Telemetry HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Circular SOC Gauge (Daly Style) */}
        <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-2xl p-6 flex flex-col items-center justify-center relative overflow-hidden shadow-xl">
          {/* Subtle background glow */}
          <div
            className={`absolute -top-24 -left-24 w-64 h-64 rounded-full blur-3xl opacity-20 pointer-events-none transition-all duration-700 ${
              isCharging ? 'bg-cyan-500' : isDischarging ? 'bg-amber-500' : 'bg-red-600'
            }`}
          />

          <div className="relative w-64 h-64 flex items-center justify-center">
            <svg className="w-full h-full -rotate-90 transform" viewBox="0 0 240 240">
              {/* Background Arc */}
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="transparent"
                stroke="#1e293b"
                strokeWidth={strokeWidth}
                strokeDasharray={`${arcLength} ${circumference}`}
                strokeLinecap="round"
                transform="rotate(-45 120 120)"
              />
              {/* Animated Foreground Arc */}
              <circle
                cx="120"
                cy="120"
                r={radius}
                fill="transparent"
                stroke={isCharging ? '#06b6d4' : isDischarging ? '#f59e0b' : '#dc2626'}
                strokeWidth={strokeWidth}
                strokeDasharray={`${arcLength} ${circumference}`}
                strokeDashoffset={strokeDashoffset}
                strokeLinecap="round"
                transform="rotate(-45 120 120)"
                className="transition-all duration-500 ease-out"
              />
            </svg>

            {/* Gauge Center Readout */}
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center select-none pt-2">
              <span className="text-xs uppercase tracking-wider font-semibold text-slate-400">
                State of Charge
              </span>
              <div className="flex items-baseline justify-center">
                <span className="text-5xl sm:text-6xl font-black tracking-tight text-white font-mono">
                  {Math.round(state.soc)}
                </span>
                <span className="text-xl font-bold text-red-500 ml-0.5">%</span>
              </div>

              {/* Status Pill */}
              <div
                className={`mt-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold flex items-center gap-1 border max-w-[186px] truncate ${
                  isCharging
                    ? 'bg-cyan-500/15 border-cyan-500/30 text-cyan-300'
                    : isDischarging
                    ? 'bg-amber-500/15 border-amber-500/30 text-amber-300'
                    : 'bg-slate-800 border-slate-700 text-slate-400'
                }`}
              >
                {isCharging && <TrendingUp className="w-3 h-3 text-cyan-400 shrink-0 animate-bounce" />}
                {isDischarging && <TrendingDown className="w-3 h-3 text-amber-400 shrink-0 animate-pulse" />}
                <span className="truncate">
                  {isCharging
                    ? `CHARGING (+${state.current.toFixed(1)}A)`
                    : isDischarging
                    ? `DISCHARGING (${state.current.toFixed(1)}A)`
                    : 'STANDBY (0.0 A)'}
                </span>
              </div>

              <span className="text-[11px] text-slate-400 font-mono mt-1.5">
                {state.remainingCapacityAh.toFixed(1)} / {params.totalCapacityAh} Ah
              </span>
            </div>
          </div>

          {params.cellCount >= 80 && (
            <div className="mt-1 text-xs font-mono text-amber-300/90 bg-amber-500/10 border border-amber-500/20 px-3 py-1 rounded-lg">
              {((state.remainingCapacityAh * state.voltage) / 1000).toFixed(1)} kWh remaining / {((params.totalCapacityAh * state.voltage) / 1000).toFixed(1)} kWh total
            </div>
          )}

          {/* Quick Pack Level Indicator Bar */}
          <div className="w-full mt-4 pt-4 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span className="font-mono">Pack Chemistry: <strong className="text-slate-200">{params.chemistry}</strong></span>
            <span className="font-mono">
              Config: <strong className="text-slate-200">{params.cellCount}S ({Math.round(state.voltage)}V{params.cellCount >= 80 ? ` • ${((params.totalCapacityAh * state.voltage) / 1000).toFixed(0)}kWh` : ''})</strong>
            </span>
          </div>
        </div>

        {/* Right: Telemetry Readouts HUD */}
        <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-3.5">
          {/* Total Voltage */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs uppercase font-medium">Pack Voltage</span>
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div className="mt-2">
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
                {state.voltage.toFixed(2)}
                <span className="text-sm font-semibold text-slate-400 ml-1">V</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Avg: {stats.avgVoltage.toFixed(3)} V/cell
              </p>
            </div>
          </div>

          {/* Real-time Current */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs uppercase font-medium">Pack Current</span>
              {isCharging ? (
                <TrendingUp className="w-4 h-4 text-cyan-400" />
              ) : isDischarging ? (
                <TrendingDown className="w-4 h-4 text-amber-400" />
              ) : (
                <Power className="w-4 h-4 text-slate-500" />
              )}
            </div>
            <div className="mt-2">
              <div
                className={`text-2xl sm:text-3xl font-extrabold font-mono tracking-tight ${
                  isCharging ? 'text-cyan-400' : isDischarging ? 'text-amber-400' : 'text-slate-200'
                }`}
              >
                {state.current > 0 ? `+${state.current.toFixed(1)}` : state.current.toFixed(1)}
                <span className="text-sm font-semibold text-slate-400 ml-1">A</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Limit: {params.chargeOverCurrentProtect}A / {params.dischargeOverCurrentProtect}A
              </p>
            </div>
          </div>

          {/* Power */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs uppercase font-medium">Total Power</span>
              <Zap className="w-4 h-4 text-red-500" />
            </div>
            <div className="mt-2">
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
                {Math.abs(state.power) >= 1000
                  ? (Math.abs(state.power) / 1000).toFixed(2)
                  : Math.abs(state.power).toFixed(0)}
                <span className="text-sm font-semibold text-slate-400 ml-1">
                  {Math.abs(state.power) >= 1000 ? 'kW' : 'W'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                {isCharging ? 'Input Charge' : isDischarging ? 'Output Load' : 'Zero Load'}
              </p>
            </div>
          </div>

          {/* Time Remaining */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs uppercase font-medium">Est. Remaining</span>
              <Clock className="w-4 h-4 text-blue-400" />
            </div>
            <div className="mt-2">
              <div className="text-base sm:text-xl font-bold text-white font-mono tracking-tight truncate">
                {timeEst.formatted}
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Based on current draw
              </p>
            </div>
          </div>

          {/* Cell Delta V */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs uppercase font-medium">Cell Delta &Delta;V</span>
              <Scale className="w-4 h-4 text-purple-400" />
            </div>
            <div className="mt-2">
              <div
                className={`text-2xl sm:text-3xl font-extrabold font-mono tracking-tight ${
                  deltaSeverity === 'good'
                    ? 'text-emerald-400'
                    : deltaSeverity === 'warning'
                    ? 'text-amber-400'
                    : 'text-red-400'
                }`}
              >
                {stats.deltaMilliVolts}
                <span className="text-sm font-semibold text-slate-400 ml-1">mV</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Max #{stats.maxIndex + 1} &bull; Min #{stats.minIndex + 1}
              </p>
            </div>
          </div>

          {/* SOH & Cycles */}
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between hover:border-slate-700 transition-colors">
            <div className="flex items-center justify-between text-slate-400">
              <span className="text-xs uppercase font-medium">Battery SOH</span>
              <Heart className="w-4 h-4 text-rose-400" />
            </div>
            <div className="mt-2">
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono tracking-tight">
                {state.soh}
                <span className="text-sm font-semibold text-emerald-400 ml-1">%</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                Cycles: <strong className="text-slate-200">{state.cycles}</strong> (Grade A)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* BMS Hardware Switches Panel */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between gap-2 flex-wrap mb-4">
          <div className="flex items-center gap-2">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500" />
            <h2 className="text-base font-bold text-white tracking-wide">
              {state.deviceInfo.switchArchitecture === 'HV Contactor'
                ? 'HV Contactor Relays & BMS Controls'
                : 'BMS MOSFET Switches & Hardware Controls'}
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            {state.deviceInfo.brandName} &bull; {state.deviceInfo.topology} &bull; Safety Interlocked
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {/* Charge MOS Switch */}
          <div
            className={`border rounded-xl p-4 transition-all ${
              state.chargeMosOn
                ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/40 border-slate-800 text-slate-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    state.chargeMosOn ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Zap className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-white">Charge MOS</h3>
                  <p className="text-[11px] text-slate-400">Charging Gate</p>
                </div>
              </div>
              <button
                onClick={() => toggleChargeMos()}
                aria-label={`Toggle Charge MOS (Currently ${state.chargeMosOn ? 'ON' : 'OFF'})`}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                  state.chargeMosOn ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    state.chargeMosOn ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Gate Status:</span>
              <span className={`font-mono font-bold ${state.chargeMosOn ? 'text-emerald-400' : 'text-slate-500'}`}>
                {state.chargeMosOn ? 'CLOSED (ACTIVE)' : 'OPEN (CUT)'}
              </span>
            </div>
          </div>

          {/* Discharge MOS Switch */}
          <div
            className={`border rounded-xl p-4 transition-all ${
              state.dischargeMosOn
                ? 'bg-emerald-950/20 border-emerald-500/40 text-emerald-300'
                : 'bg-slate-800/40 border-slate-800 text-slate-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    state.dischargeMosOn ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Power className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-white">Discharge MOS</h3>
                  <p className="text-[11px] text-slate-400">Load Output Gate</p>
                </div>
              </div>
              <button
                onClick={() => toggleDischargeMos()}
                aria-label={`Toggle Discharge MOS (Currently ${state.dischargeMosOn ? 'ON' : 'OFF'})`}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                  state.dischargeMosOn ? 'bg-emerald-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    state.dischargeMosOn ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Gate Status:</span>
              <span className={`font-mono font-bold ${state.dischargeMosOn ? 'text-emerald-400' : 'text-slate-500'}`}>
                {state.dischargeMosOn ? 'CLOSED (ACTIVE)' : 'OPEN (CUT)'}
              </span>
            </div>
          </div>

          {/* Active Balancing Equalizer Switch */}
          <div
            className={`border rounded-xl p-4 transition-all ${
              state.balanceMosOn
                ? 'bg-blue-950/20 border-blue-500/40 text-blue-300'
                : 'bg-slate-800/40 border-slate-800 text-slate-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    state.balanceMosOn ? 'bg-blue-500/20 text-blue-400' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Scale className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-white">Active Balance</h3>
                  <p className="text-[11px] text-slate-400">Equalizer Circuit</p>
                </div>
              </div>
              <button
                onClick={() => toggleBalanceMos()}
                aria-label={`Toggle Active Balancing (Currently ${state.balanceMosOn ? 'ON' : 'OFF'})`}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                  state.balanceMosOn ? 'bg-blue-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    state.balanceMosOn ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Active Equalizing:</span>
              <span className={`font-mono font-bold ${state.balanceMosOn ? 'text-blue-400' : 'text-slate-500'}`}>
                {state.balanceMosOn
                  ? `${state.balancingCells.filter(Boolean).length} Cells Balancing`
                  : 'OFF'}
              </span>
            </div>
          </div>

          {/* Heating Film MOS Switch (For Low-Temp Models) */}
          <div
            className={`border rounded-xl p-4 transition-all ${
              state.heatingMosOn
                ? 'bg-amber-950/20 border-amber-500/40 text-amber-300'
                : 'bg-slate-800/40 border-slate-800 text-slate-400'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <div
                  className={`w-8 h-8 rounded-lg flex items-center justify-center ${
                    state.heatingMosOn ? 'bg-amber-500/20 text-amber-400' : 'bg-slate-800 text-slate-500'
                  }`}
                >
                  <Flame className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="font-semibold text-sm text-white">Self-Heating</h3>
                  <p className="text-[11px] text-slate-400">Low-Temp Pad</p>
                </div>
              </div>
              <button
                onClick={() => toggleHeatingMos()}
                aria-label={`Toggle Self-Heating Film (Currently ${state.heatingMosOn ? 'ON' : 'OFF'})`}
                className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors focus:outline-none ${
                  state.heatingMosOn ? 'bg-amber-500' : 'bg-slate-700'
                }`}
              >
                <span
                  className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                    state.heatingMosOn ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>
            <div className="mt-3 pt-2 border-t border-slate-800/80 flex items-center justify-between text-xs">
              <span className="text-slate-400">Film Current:</span>
              <span className={`font-mono font-bold ${state.heatingMosOn ? 'text-amber-400' : 'text-slate-500'}`}>
                {state.heatingMosOn ? 'ACTIVE (45W)' : 'OFF'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Thermal Sensors & Cell Quick Peek */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Thermal Sensors (Daly NTC Sensors) */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Thermometer className="w-4 h-4 text-amber-400" />
              <h3 className="font-bold text-sm text-white">NTC Temperature Probes</h3>
            </div>
            <span className="text-xs text-slate-400 font-mono">
              Max Temp Limit: {params.chargeHighTempProtect}°C
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div className="bg-slate-800/60 border border-slate-800 p-3 rounded-xl">
              <span className="text-[11px] text-slate-400 uppercase font-medium">T1 MOS Heatsink</span>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {state.temperatures.t1Mos.toFixed(1)}°C
              </div>
              <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-amber-500 h-full rounded-full"
                  style={{ width: `${Math.min(100, (state.temperatures.t1Mos / 90) * 100)}%` }}
                />
              </div>
            </div>

            <div className="bg-slate-800/60 border border-slate-800 p-3 rounded-xl">
              <span className="text-[11px] text-slate-400 uppercase font-medium">T2 Cell Probe 1</span>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {state.temperatures.t2Battery1.toFixed(1)}°C
              </div>
              <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full"
                  style={{ width: `${Math.min(100, (state.temperatures.t2Battery1 / 70) * 100)}%` }}
                />
              </div>
            </div>

            <div className="bg-slate-800/60 border border-slate-800 p-3 rounded-xl">
              <span className="text-[11px] text-slate-400 uppercase font-medium">T3 Cell Probe 2</span>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {state.temperatures.t3Battery2.toFixed(1)}°C
              </div>
              <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-emerald-500 h-full rounded-full"
                  style={{ width: `${Math.min(100, (state.temperatures.t3Battery2 / 70) * 100)}%` }}
                />
              </div>
            </div>

            <div className="bg-slate-800/60 border border-slate-800 p-3 rounded-xl">
              <span className="text-[11px] text-slate-400 uppercase font-medium">T4 Ambient</span>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {state.temperatures.t4Ambient.toFixed(1)}°C
              </div>
              <div className="w-full bg-slate-700 h-1.5 rounded-full mt-2 overflow-hidden">
                <div
                  className="bg-blue-400 h-full rounded-full"
                  style={{ width: `${Math.min(100, (state.temperatures.t4Ambient / 60) * 100)}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Quick Cell Delta Summary */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-red-500" />
                <h3 className="font-bold text-sm text-white">Cell Balancing Summary</h3>
              </div>
              <button
                onClick={() => setSelectedTab('cells')}
                className="text-xs text-red-400 hover:text-red-300 flex items-center gap-1 font-medium"
              >
                <span>View all {params.cellCount} cells</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3 mt-2">
              <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-red-400 font-bold uppercase tracking-wider">Highest Cell</span>
                <div className="text-lg font-extrabold text-white font-mono mt-0.5">
                  Cell #{stats.maxIndex + 1}: {stats.maxVoltage.toFixed(3)} V
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  +{(stats.maxVoltage - stats.avgVoltage).toFixed(3)}V above avg
                </p>
              </div>

              <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
                <span className="text-[10px] text-cyan-400 font-bold uppercase tracking-wider">Lowest Cell</span>
                <div className="text-lg font-extrabold text-white font-mono mt-0.5">
                  Cell #{stats.minIndex + 1}: {stats.minVoltage.toFixed(3)} V
                </div>
                <p className="text-[10px] text-slate-400 mt-0.5">
                  {(stats.minVoltage - stats.avgVoltage).toFixed(3)}V below avg
                </p>
              </div>
            </div>
          </div>

          <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between text-xs text-slate-400">
            <span>Balancing threshold: <strong className="text-slate-300 font-mono">{params.balanceDeltaThreshold * 1000}mV</strong></span>
            <span className="font-semibold text-emerald-400">
              {stats.deltaMilliVolts <= 30 ? 'Pack Balanced' : 'Equalizing In Progress'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
