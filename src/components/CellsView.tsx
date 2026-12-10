import React, { useEffect, useState } from 'react';
import { useBMS } from '../context/BMSContext';
import { computeCellStats, getDeltaSeverity } from '../utils/bms-math';
import {
  Scale,
  ArrowUpRight,
  ArrowDownRight,
  CheckCircle2,
  AlertCircle,
  Activity,
  CornerDownLeft,
  Layers
} from 'lucide-react';

const CELLS_PER_MODULE = 24;

export const CellsView: React.FC = () => {
  const { state, params, toggleBalanceMos, injectFault, applySingleCellVoltage } = useBMS();
  const [selectedCellIdx, setSelectedCellIdx] = useState<number | null>(null);
  const [activeModule, setActiveModule] = useState<number>(0);
  const [cellVoltageInput, setCellVoltageInput] = useState<string>('');
  const [cellInputError, setCellInputError] = useState<string | null>(null);
  const [cellInputSuccess, setCellInputSuccess] = useState<string | null>(null);

  useEffect(() => {
    setSelectedCellIdx(null);
    setActiveModule(0);
  }, [params.cellCount]);

  const handleSelectCell = (idx: number) => {
    setSelectedCellIdx(idx);
    setCellVoltageInput(state.cellVoltages[idx].toFixed(3));
    setCellInputError(null);
    setCellInputSuccess(null);
  };

  const handleCellVoltageSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (selectedCellIdx === null) return;
    const res = applySingleCellVoltage(selectedCellIdx, cellVoltageInput);
    if (!res.valid) {
      setCellInputError(res.errors.cellVoltage || 'Invalid cell voltage');
      setCellInputSuccess(null);
      return;
    }
    setCellInputError(null);
    setCellInputSuccess(
      `Cell #${(selectedCellIdx + 1).toString().padStart(2, '0')} updated to ${Number(cellVoltageInput).toFixed(3)} V`
    );
  };

  const stats = computeCellStats(state.cellVoltages);
  const deltaSeverity = getDeltaSeverity(stats.deltaMilliVolts);
  const nominalMin = params.cellUnderVoltageProtect;
  const nominalMax = params.cellOverVoltageProtect;

  return (
    <div className="space-y-6">
      {/* Top Cell Delta & Balance Statistics Bar */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center font-bold text-lg ${
                deltaSeverity === 'good'
                  ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  : deltaSeverity === 'warning'
                  ? 'bg-amber-500/20 text-amber-400 border border-amber-500/30'
                  : 'bg-red-500/20 text-red-400 border border-red-500/30 animate-pulse'
              }`}
            >
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">
                  Cell Voltage Difference (&Delta;V)
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold uppercase ${
                    deltaSeverity === 'good'
                      ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      : deltaSeverity === 'warning'
                      ? 'bg-amber-500/15 text-amber-400 border border-amber-500/30'
                      : 'bg-red-500/20 text-red-400 border border-red-500/30'
                  }`}
                >
                  {deltaSeverity === 'good' ? 'Balanced (<30mV)' : deltaSeverity === 'warning' ? 'Moderate Drift' : 'High Imbalance'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Active Balancing Trigger: &ge; {params.balanceStartVoltage}V with &Delta;V &ge; {params.balanceDeltaThreshold * 1000}mV
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-4 flex-wrap">
            {/* Quick stats mini cards */}
            <div className="bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Delta &Delta;V</span>
              <div className="text-xl font-extrabold text-white font-mono">
                {stats.deltaMilliVolts} <span className="text-xs font-normal text-slate-400">mV</span>
              </div>
            </div>

            <div className="bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700">
              <span className="text-[10px] text-red-400 uppercase font-semibold flex items-center gap-1">
                <ArrowUpRight className="w-3 h-3" /> Max (Cell #{stats.maxIndex + 1})
              </span>
              <div className="text-xl font-extrabold text-white font-mono">
                {stats.maxVoltage.toFixed(3)} <span className="text-xs font-normal text-slate-400">V</span>
              </div>
            </div>

            <div className="bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700">
              <span className="text-[10px] text-cyan-400 uppercase font-semibold flex items-center gap-1">
                <ArrowDownRight className="w-3 h-3" /> Min (Cell #{stats.minIndex + 1})
              </span>
              <div className="text-xl font-extrabold text-white font-mono">
                {stats.minVoltage.toFixed(3)} <span className="text-xs font-normal text-slate-400">V</span>
              </div>
            </div>

            <div className="bg-slate-800/80 px-3.5 py-2 rounded-xl border border-slate-700">
              <span className="text-[10px] text-slate-400 uppercase font-semibold">Average</span>
              <div className="text-xl font-extrabold text-white font-mono">
                {stats.avgVoltage.toFixed(3)} <span className="text-xs font-normal text-slate-400">V</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Controls for Balancing */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs">
          <div className="flex items-center gap-3">
            <span className="text-slate-400">
              Balancing Equalizer: <strong className={state.balanceMosOn ? 'text-blue-400' : 'text-slate-500'}>
                {state.balanceMosOn ? 'ACTIVE' : 'DISABLED'}
              </strong>
            </span>
            <button
              onClick={() => toggleBalanceMos()}
              className="text-xs px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 transition-colors"
            >
              {state.balanceMosOn ? 'Disable Balancing' : 'Enable Balancing'}
            </button>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-slate-400 hidden sm:inline">Simulation test:</span>
            <button
              onClick={() => injectFault('imbalance')}
              className="px-2.5 py-1 rounded bg-red-600/20 hover:bg-red-600/30 text-red-300 border border-red-500/30 text-xs font-medium transition-colors"
            >
              Simulate Cell Imbalance
            </button>
          </div>
        </div>
      </div>

      {/* HV EV Battery Module Selector (shown when pack has > 32 cells, e.g. 90S - 240S) */}
      {state.cellVoltages.length > 32 && (() => {
        const totalModules = Math.ceil(state.cellVoltages.length / CELLS_PER_MODULE);
        const maxMod = Math.floor(stats.maxIndex / CELLS_PER_MODULE);
        const minMod = Math.floor(stats.minIndex / CELLS_PER_MODULE);
        return (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Layers className="w-4 h-4 text-amber-400" />
                <span className="text-xs font-bold text-white uppercase tracking-wider">
                  HV Battery Pack Modules ({totalModules} Modules &times; {CELLS_PER_MODULE} Cells)
                </span>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule(maxMod);
                    handleSelectCell(stats.maxIndex);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-red-600/20 hover:bg-red-600/30 border border-red-500/40 text-red-300 font-mono text-[11px]"
                >
                  Jump to Max (#{stats.maxIndex + 1})
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModule(minMod);
                    handleSelectCell(stats.minIndex);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 text-cyan-300 font-mono text-[11px]"
                >
                  Jump to Min (#{stats.minIndex + 1})
                </button>
              </div>
            </div>

            <div className="flex items-center gap-1.5 flex-wrap">
              {Array.from({ length: totalModules }, (_, mIdx) => {
                const startNum = mIdx * CELLS_PER_MODULE + 1;
                const endNum = Math.min(state.cellVoltages.length, (mIdx + 1) * CELLS_PER_MODULE);
                const hasMax = mIdx === maxMod;
                const hasMin = mIdx === minMod;
                return (
                  <button
                    type="button"
                    key={mIdx}
                    onClick={() => setActiveModule(mIdx)}
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-mono transition-colors flex items-center gap-1.5 ${
                      activeModule === mIdx
                        ? 'bg-red-600 text-white font-bold shadow-md shadow-red-600/20'
                        : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                    }`}
                  >
                    <span>
                      M{mIdx + 1} ({startNum}–{endNum})
                    </span>
                    {hasMax && <span className="w-1.5 h-1.5 rounded-full bg-red-300" title="Contains Max Cell" />}
                    {hasMin && <span className="w-1.5 h-1.5 rounded-full bg-cyan-300" title="Contains Min Cell" />}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })()}

      {/* Grid of Individual Cells */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-8 gap-3">
        {(() => {
          const isModuleView = state.cellVoltages.length > 32;
          const startIdx = isModuleView ? activeModule * CELLS_PER_MODULE : 0;
          const endIdx = isModuleView
            ? Math.min(state.cellVoltages.length, startIdx + CELLS_PER_MODULE)
            : state.cellVoltages.length;
          return state.cellVoltages.slice(startIdx, endIdx).map((voltage, offset) => {
            const idx = startIdx + offset;
            const isMax = idx === stats.maxIndex;
            const isMin = idx === stats.minIndex;
            const isBalancing = state.balancingCells[idx];
            const diffFromAvg = Math.round((voltage - stats.avgVoltage) * 1000);
            const resistance = state.cellResistances[idx] || 0.28;

            // Fill percentage based on cutoff thresholds
            const fillPercent = Math.min(
              100,
              Math.max(0, ((voltage - nominalMin) / (nominalMax - nominalMin)) * 100)
            );

            return (
            <button
              type="button"
              key={idx}
              onClick={() => handleSelectCell(idx)}
              aria-label={`Select Cell ${(idx + 1).toString().padStart(2, '0')} (${voltage.toFixed(3)}V)`}
              className={`text-left w-full bg-slate-900 border rounded-xl p-3 relative cursor-pointer transition-all hover:border-slate-600 select-none ${
                isMax
                  ? 'border-red-500/60 ring-1 ring-red-500/30 shadow-md shadow-red-500/10'
                  : isMin
                  ? 'border-cyan-500/60 ring-1 ring-cyan-500/30 shadow-md shadow-cyan-500/10'
                  : 'border-slate-800'
              } ${selectedCellIdx === idx ? 'bg-slate-800/80' : ''}`}
            >
              {/* Header: Cell Number + Badges */}
              <div className="flex items-center justify-between gap-1 mb-2">
                <span className="text-xs font-bold text-slate-300 font-mono whitespace-nowrap">
                  Cell {(idx + 1).toString().padStart(2, '0')}
                </span>

                <div className="flex items-center gap-1 shrink-0">
                  {isBalancing && (
                    <span
                      title="Active Balancing Equalizing in progress"
                      className="flex items-center gap-0.5 px-1 py-0.5 rounded text-[9px] font-mono font-bold leading-none bg-blue-500/20 text-blue-300 border border-blue-500/40 animate-pulse"
                    >
                      <Activity className="w-2.5 h-2.5" />
                      BAL
                    </span>
                  )}
                  {isMax && (
                    <span className="px-1 py-0.5 rounded text-[9px] font-bold leading-none bg-red-600 text-white uppercase tracking-wider">
                      MAX
                    </span>
                  )}
                  {isMin && (
                    <span className="px-1 py-0.5 rounded text-[9px] font-bold leading-none bg-cyan-600 text-white uppercase tracking-wider">
                      MIN
                    </span>
                  )}
                </div>
              </div>

              {/* Exact Voltage Display (Daly 3-4 Decimals) */}
              <div className="text-lg font-black font-mono text-white tracking-tight">
                {voltage.toFixed(3)}
                <span className="text-xs font-normal text-slate-400 ml-0.5">V</span>
              </div>

              {/* Voltage Bar Indicator */}
              <div className="w-full bg-slate-800 h-2 rounded-full mt-2.5 overflow-hidden">
                <div
                  className={`h-full rounded-full transition-all duration-300 ${
                    isMax
                      ? 'bg-red-500'
                      : isMin
                      ? 'bg-cyan-400'
                      : 'bg-emerald-500'
                  }`}
                  style={{ width: `${fillPercent}%` }}
                />
              </div>

              {/* Sub metrics: Deviation from average and resistance */}
              <div className="mt-2.5 pt-2 border-t border-slate-800/80 flex items-center justify-between text-[10px] text-slate-400 font-mono">
                <span className={diffFromAvg > 0 ? 'text-red-400' : diffFromAvg < 0 ? 'text-cyan-400' : 'text-slate-400'}>
                  {diffFromAvg > 0 ? `+${diffFromAvg}` : diffFromAvg} mV
                </span>
                <span>{resistance.toFixed(2)} m&Omega;</span>
              </div>
            </button>
          );
          });
        })()}
      </div>

      {/* Selected Cell Inspector Modal/Card (if user clicks on any cell) */}
      {selectedCellIdx !== null && (
        <div className="bg-slate-900 border border-slate-700 rounded-2xl p-5 shadow-2xl">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <div className="w-3 h-3 rounded-full bg-red-500" />
              <h3 className="text-base font-bold text-white">
                Cell #{(selectedCellIdx + 1).toString().padStart(2, '0')} Telemetry Details
              </h3>
            </div>
            <button
              onClick={() => setSelectedCellIdx(null)}
              className="text-xs text-slate-400 hover:text-white px-2 py-1 rounded bg-slate-800 hover:bg-slate-700"
            >
              Close
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
              <span className="text-[11px] text-slate-400">Current Cell Voltage</span>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {state.cellVoltages[selectedCellIdx].toFixed(4)} V
              </div>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
              <span className="text-[11px] text-slate-400">Pack Average Deviation</span>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {(state.cellVoltages[selectedCellIdx] - stats.avgVoltage > 0 ? '+' : '')}
                {((state.cellVoltages[selectedCellIdx] - stats.avgVoltage) * 1000).toFixed(1)} mV
              </div>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
              <span className="text-[11px] text-slate-400">Internal Resistance</span>
              <div className="text-2xl font-bold font-mono text-white mt-1">
                {(state.cellResistances[selectedCellIdx] || 0.28).toFixed(2)} m&Omega;
              </div>
            </div>

            <div className="bg-slate-800/80 p-3 rounded-xl border border-slate-700">
              <span className="text-[11px] text-slate-400">Balancing Status</span>
              <div className="text-base font-bold font-mono text-white mt-1">
                {state.balancingCells[selectedCellIdx] ? (
                  <span className="text-blue-400 flex items-center gap-1">
                    <Activity className="w-4 h-4 animate-spin" /> Bleeding / Equalizing
                  </span>
                ) : (
                  <span className="text-slate-400">Standby (Equalized)</span>
                )}
              </div>
            </div>
          </div>

          {/* Manual Voltage Entry for Selected Cell */}
          <form
            onSubmit={handleCellVoltageSubmit}
            noValidate
            className="mt-4 pt-4 border-t border-slate-800 flex flex-col sm:flex-row sm:items-end gap-3"
          >
            <div className="flex-1 max-w-xs">
              <label
                htmlFor="single-cell-voltage-input"
                className="block text-xs font-semibold text-slate-300 mb-1"
              >
                Set Cell #{(selectedCellIdx + 1).toString().padStart(2, '0')} Voltage (V)
              </label>
              <input
                id="single-cell-voltage-input"
                type="number"
                step="0.001"
                value={cellVoltageInput}
                onChange={(e) => {
                  setCellVoltageInput(e.target.value);
                  setCellInputError(null);
                }}
                placeholder="e.g. 3.335"
                className={`w-full bg-slate-950 border rounded-lg px-3 py-2 text-sm text-white font-mono focus:outline-none ${
                  cellInputError
                    ? 'border-red-500'
                    : 'border-slate-700 focus:border-red-500'
                }`}
              />
            </div>

            <button
              type="submit"
              className="px-5 py-2 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold text-sm flex items-center justify-center gap-1.5 shadow-lg shadow-red-600/30 transition-colors cursor-pointer"
            >
              <span>Enter</span>
              <CornerDownLeft className="w-4 h-4" />
            </button>

            {cellInputError && (
              <p role="alert" className="text-xs text-red-400 flex items-center gap-1 pb-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{cellInputError}</span>
              </p>
            )}

            {cellInputSuccess && (
              <p role="status" className="text-xs text-emerald-400 flex items-center gap-1 pb-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{cellInputSuccess}</span>
              </p>
            )}
          </form>
        </div>
      )}
    </div>
  );
};
