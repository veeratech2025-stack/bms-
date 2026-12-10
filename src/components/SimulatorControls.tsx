import React, { useEffect, useState } from 'react';
import { useBMS } from '../context/BMSContext';
import { stateToManualInput } from '../utils/bms-input';
import {
  X,
  Sliders,
  Zap,
  Thermometer,
  ShieldAlert,
  Play,
  Pause,
  RotateCcw,
  CornerDownLeft
} from 'lucide-react';

export const SimulatorControls: React.FC = () => {
  const {
    isSimulatorDrawerOpen,
    setIsSimulatorDrawerOpen,
    simTargetCurrent,
    setSimTargetCurrent,
    simAmbientTemp,
    setSimAmbientTemp,
    simPaused,
    setSimPaused,
    injectFault,
    clearAlarms,
    applyManualData,
    state,
    params,
  } = useBMS();

  const isHvEv = params.cellCount >= 80;
  const maxDsgSlider = -Math.max(100, params.dischargeOverCurrentProtect);
  const maxChgSlider = Math.max(60, params.chargeOverCurrentProtect);

  const [currentInput, setCurrentInput] = useState(simTargetCurrent.toFixed(1));
  const [tempInput, setTempInput] = useState(String(simAmbientTemp));

  useEffect(() => {
    setCurrentInput(simTargetCurrent.toFixed(1));
  }, [simTargetCurrent]);

  useEffect(() => {
    setTempInput(String(simAmbientTemp));
  }, [simAmbientTemp]);

  if (!isSimulatorDrawerOpen) return null;

  const handleApplySimInputs = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedI = Number(currentInput);
    const parsedT = Number(tempInput);
    if (!Number.isFinite(parsedI) || !Number.isFinite(parsedT)) return;

    setSimTargetCurrent(parsedI);
    setSimAmbientTemp(parsedT);

    // Immediately reflect into BMS state so user sees changes even in Manual Mode
    const snapshot = stateToManualInput(state);
    snapshot.current = parsedI.toFixed(1);
    snapshot.t4Ambient = parsedT.toFixed(1);
    applyManualData(snapshot);
  };

  return (
    <div className="fixed inset-y-0 right-0 z-50 w-full max-w-md bg-slate-900/98 backdrop-blur-md border-l border-slate-800 shadow-2xl flex flex-col animate-slideLeft">
      {/* Drawer Header */}
      <div className="p-4 border-b border-slate-800 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Sliders className="w-5 h-5 text-red-500" />
          <h2 className="font-bold text-white tracking-wide text-sm">
            Veeratech BMS Physics & Load Simulator
          </h2>
        </div>
        <button
          onClick={() => setIsSimulatorDrawerOpen(false)}
          aria-label="Close Simulator Drawer"
          className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-5 space-y-6 text-xs">
        {/* Live Simulation Controls */}
        <div className="bg-slate-800/60 border border-slate-700 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200">Simulation Engine</span>
            <button
              onClick={() => setSimPaused((p) => !p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors ${
                simPaused
                  ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40'
              }`}
            >
              {simPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{simPaused ? 'Resume Physics' : 'Running (1 Hz)'}</span>
            </button>
          </div>
          <p className="text-[11px] text-slate-400">
            Calculates real-time Coulomb counting (Ah), I&sup2;R heatsink temperature, voltage sag, and active cell balancing equalization.
          </p>
        </div>

        {/* Current Slider & Presets */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Zap className="w-4 h-4 text-cyan-400" />
              Target Current Draw / Charge
            </span>
            <span
              className={`font-mono font-bold text-sm ${
                simTargetCurrent > 0
                  ? 'text-cyan-400'
                  : simTargetCurrent < 0
                  ? 'text-amber-400'
                  : 'text-slate-400'
              }`}
            >
              {simTargetCurrent > 0 ? `+${simTargetCurrent.toFixed(1)} A (Chg)` : `${simTargetCurrent.toFixed(1)} A (Dsg)`}
            </span>
          </div>

          <input
            type="range"
            min={maxDsgSlider}
            max={maxChgSlider}
            step={isHvEv ? 5 : 1}
            value={Math.max(maxDsgSlider, Math.min(maxChgSlider, simTargetCurrent))}
            onChange={(e) => setSimTargetCurrent(parseFloat(e.target.value))}
            className="w-full accent-red-500 cursor-pointer h-2 bg-slate-700 rounded-lg"
          />

          <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>{maxDsgSlider} A (Max Dsg)</span>
            <span>0 A (Idle)</span>
            <span>+{maxChgSlider} A (Max Chg)</span>
          </div>

          {/* Quick Current Presets */}
          {isHvEv ? (
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                onClick={() => setSimTargetCurrent(Math.round(params.chargeOverCurrentProtect * 0.8))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                +{Math.round(params.chargeOverCurrentProtect * 0.8)}A DCFC
              </button>
              <button
                onClick={() => setSimTargetCurrent(Math.round(params.chargeOverCurrentProtect * 0.35))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                +{Math.round(params.chargeOverCurrentProtect * 0.35)}A Fast Chg
              </button>
              <button
                onClick={() => setSimTargetCurrent(0)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                0A Park
              </button>
              <button
                onClick={() => setSimTargetCurrent(-Math.round(params.dischargeOverCurrentProtect * 0.2))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                -{Math.round(params.dischargeOverCurrentProtect * 0.2)}A Cruise
              </button>
              <button
                onClick={() => setSimTargetCurrent(-Math.round(params.dischargeOverCurrentProtect * 0.55))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                -{Math.round(params.dischargeOverCurrentProtect * 0.55)}A Accel
              </button>
              <button
                onClick={() => setSimTargetCurrent(-Math.round(params.dischargeOverCurrentProtect * 0.85))}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                -{Math.round(params.dischargeOverCurrentProtect * 0.85)}A Peak EV
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2 pt-1">
              <button
                onClick={() => setSimTargetCurrent(30)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                +30A Fast AC
              </button>
              <button
                onClick={() => setSimTargetCurrent(10)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                +10A Solar PV
              </button>
              <button
                onClick={() => setSimTargetCurrent(0)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                0A Standby
              </button>
              <button
                onClick={() => setSimTargetCurrent(-20)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                -20A Normal Load
              </button>
              <button
                onClick={() => setSimTargetCurrent(-65)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                -65A Inverter Peak
              </button>
              <button
                onClick={() => setSimTargetCurrent(-95)}
                className="p-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-mono text-[11px]"
              >
                -95A Heavy Motor
              </button>
            </div>
          )}
        </div>

        {/* Ambient Temperature Slider */}
        <div className="space-y-3 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-bold text-slate-200 uppercase tracking-wider flex items-center gap-1.5">
              <Thermometer className="w-4 h-4 text-blue-400" />
              Ambient Environment Temp
            </span>
            <span className="font-mono font-bold text-sm text-blue-400">
              {simAmbientTemp}°C
            </span>
          </div>

          <input
            type="range"
            min="-15"
            max="55"
            step="1"
            value={simAmbientTemp}
            onChange={(e) => setSimAmbientTemp(parseInt(e.target.value, 10))}
            className="w-full accent-blue-500 cursor-pointer h-2 bg-slate-700 rounded-lg"
          />

          <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>-15°C (Freezing)</span>
            <span>+24°C (Nominal)</span>
            <span>+55°C (Extreme Heat)</span>
          </div>
        </div>

        {/* Direct Exact Numeric Input + Enter */}
        <form
          onSubmit={handleApplySimInputs}
          className="bg-slate-800/50 border border-slate-700 rounded-xl p-3.5 space-y-3"
        >
          <span className="font-bold text-slate-200 uppercase tracking-wider block">
            Exact Value Entry
          </span>
          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label htmlFor="sim-exact-current" className="block text-[10px] text-slate-400 mb-1">
                Current (A)
              </label>
              <input
                id="sim-exact-current"
                type="number"
                step="0.1"
                value={currentInput}
                onChange={(e) => setCurrentInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs focus:border-red-500 focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="sim-exact-temp" className="block text-[10px] text-slate-400 mb-1">
                Ambient Temp (°C)
              </label>
              <input
                id="sim-exact-temp"
                type="number"
                step="0.5"
                value={tempInput}
                onChange={(e) => setTempInput(e.target.value)}
                className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-mono text-xs focus:border-red-500 focus:outline-none"
              />
            </div>
          </div>
          <button
            type="submit"
            className="w-full py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
          >
            <span>Enter</span>
            <CornerDownLeft className="w-3.5 h-3.5" />
          </button>
        </form>

        {/* Fault Injection Testing Sandbox */}
        <div className="space-y-3 pt-3 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-red-500" />
              Fault Injection Sandbox
            </span>
            {state.activeAlarms.length > 0 && (
              <button
                onClick={clearAlarms}
                className="text-red-400 hover:text-red-300 text-[11px] font-semibold flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
          <p className="text-[11px] text-slate-400">
            Inject abnormal hardware conditions to observe Veeratech BMS automatic safety interlocks:
          </p>

          <div className="grid grid-cols-2 gap-2">
            <button
              onClick={() => injectFault('covp')}
              className="p-2.5 rounded-lg bg-red-950/30 hover:bg-red-900/40 border border-red-500/30 text-left transition-colors"
            >
              <div className="font-bold text-red-400">Cell Overvoltage</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Cell spike to 3.70V</div>
            </button>

            <button
              onClick={() => injectFault('cuvp')}
              className="p-2.5 rounded-lg bg-red-950/30 hover:bg-red-900/40 border border-red-500/30 text-left transition-colors"
            >
              <div className="font-bold text-red-400">Cell Undervoltage</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Cell dip to 2.42V</div>
            </button>

            <button
              onClick={() => injectFault('imbalance')}
              className="p-2.5 rounded-lg bg-amber-950/30 hover:bg-amber-900/40 border border-amber-500/30 text-left transition-colors"
            >
              <div className="font-bold text-amber-400">Cell Imbalance</div>
              <div className="text-[10px] text-slate-400 mt-0.5">&Delta;V delta &gt; 120mV</div>
            </button>

            <button
              onClick={() => injectFault('freeze')}
              className="p-2.5 rounded-lg bg-cyan-950/30 hover:bg-cyan-900/40 border border-cyan-500/30 text-left transition-colors"
            >
              <div className="font-bold text-cyan-400">Freeze Charge</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Cold temp lockout</div>
            </button>

            <button
              onClick={() => injectFault('chg_ocp')}
              className="p-2.5 rounded-lg bg-red-950/30 hover:bg-red-900/40 border border-red-500/30 text-left transition-colors"
            >
              <div className="font-bold text-red-400">CHG Overcurrent</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Charge current surge</div>
            </button>

            <button
              onClick={() => injectFault('thermal_runaway')}
              className="p-2.5 rounded-lg bg-rose-950/30 hover:bg-rose-900/40 border border-rose-500/30 text-left transition-colors"
            >
              <div className="font-bold text-rose-400">MOS Overheat</div>
              <div className="text-[10px] text-slate-400 mt-0.5">Heatsink spike to 92°C</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
