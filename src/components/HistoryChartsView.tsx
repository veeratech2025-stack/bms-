import React, { useState, useMemo } from 'react';
import { useBMS } from '../context/BMSContext';
import {
  LineChart as ChartIcon,
  Download,
  Trash2,
  Zap,
  TrendingUp,
  Scale,
  Thermometer,
  Layers
} from 'lucide-react';

export const HistoryChartsView: React.FC = () => {
  const { history, clearHistory, state } = useBMS();
  const [activeMetric, setActiveMetric] = useState<'voltage' | 'current' | 'soc' | 'deltaMv'>('voltage');

  // Compute metrics statistics
  const stats = useMemo(() => {
    if (history.length === 0) return { minV: 0, maxV: 0, maxI: 0, minI: 0, maxDelta: 0 };
    let minV = history[0].voltage;
    let maxV = history[0].voltage;
    let maxI = history[0].current;
    let minI = history[0].current;
    let maxDelta = history[0].deltaMv;

    for (const pt of history) {
      if (pt.voltage < minV) minV = pt.voltage;
      if (pt.voltage > maxV) maxV = pt.voltage;
      if (pt.current > maxI) maxI = pt.current;
      if (pt.current < minI) minI = pt.current;
      if (pt.deltaMv > maxDelta) maxDelta = pt.deltaMv;
    }

    return { minV, maxV, maxI, minI, maxDelta };
  }, [history]);

  // Export to CSV
  const handleExportCsv = () => {
    if (history.length === 0) return;
    const header = 'Timestamp,Time,Voltage(V),Current(A),SOC(%),Power(W),Delta(mV),MaxTemp(C)\n';
    const rows = history
      .map(
        (p) =>
          `${p.timestamp},"${p.time}",${p.voltage.toFixed(2)},${p.current.toFixed(1)},${p.soc.toFixed(1)},${p.power},${p.deltaMv},${p.maxTemp}`
      )
      .join('\n');

    const blob = new Blob([header + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `veeratech_bms_telemetry_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Generate SVG Path for active metric
  const svgWidth = 800;
  const svgHeight = 260;
  const padding = { top: 25, right: 30, bottom: 40, left: 55 };
  const graphWidth = svgWidth - padding.left - padding.right;
  const graphHeight = svgHeight - padding.top - padding.bottom;

  const points = useMemo(() => {
    if (history.length < 2) return [];

    let values: number[] = [];
    if (activeMetric === 'voltage') values = history.map((p) => p.voltage);
    else if (activeMetric === 'current') values = history.map((p) => p.current);
    else if (activeMetric === 'soc') values = history.map((p) => p.soc);
    else values = history.map((p) => p.deltaMv);

    let min = Math.min(...values);
    let max = Math.max(...values);

    // Provide a small margin so flat lines don't hug edges
    if (max === min) {
      max += 1;
      min -= 1;
    } else {
      const margin = (max - min) * 0.15;
      max += margin;
      min -= margin;
    }

    return values.map((val, idx) => {
      const x = padding.left + (idx / (history.length - 1)) * graphWidth;
      const y = padding.top + graphHeight - ((val - min) / (max - min)) * graphHeight;
      return { x, y, val, time: history[idx].time };
    });
  }, [history, activeMetric, graphWidth, graphHeight]);

  const pathD = useMemo(() => {
    if (points.length === 0) return '';
    return points.reduce((acc, curr, idx) => {
      return `${acc} ${idx === 0 ? 'M' : 'L'} ${curr.x.toFixed(1)} ${curr.y.toFixed(1)}`;
    }, '');
  }, [points]);

  const areaD = useMemo(() => {
    if (points.length === 0) return '';
    const first = points[0];
    const last = points[points.length - 1];
    const baselineY = padding.top + graphHeight;
    return `${pathD} L ${last.x.toFixed(1)} ${baselineY} L ${first.x.toFixed(1)} ${baselineY} Z`;
  }, [pathD, points, graphHeight]);

  const metricConfig = {
    voltage: { label: 'Pack Voltage', unit: 'V', color: '#ef4444', gradient: 'redGrad' },
    current: { label: 'Pack Current', unit: 'A', color: '#06b6d4', gradient: 'cyanGrad' },
    soc: { label: 'State of Charge', unit: '%', color: '#10b981', gradient: 'emeraldGrad' },
    deltaMv: { label: 'Cell Delta &Delta;V', unit: 'mV', color: '#a855f7', gradient: 'purpleGrad' },
  }[activeMetric];

  return (
    <div className="space-y-6">
      {/* Top Controls Header */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-red-600/20 text-red-400 border border-red-500/30 flex items-center justify-center">
            <ChartIcon className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-wide">
              Real-Time Telemetry Trend Curves
            </h2>
            <p className="text-xs text-slate-400 font-mono mt-0.5">
              Live buffered streaming data ({history.length} samples recorded)
            </p>
          </div>
        </div>

        {/* Metric Selector Tabs */}
        <div className="flex items-center gap-1.5 bg-slate-800/80 p-1 rounded-xl border border-slate-700 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveMetric('voltage')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeMetric === 'voltage' ? 'bg-red-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Voltage (V)</span>
          </button>

          <button
            onClick={() => setActiveMetric('current')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeMetric === 'current' ? 'bg-cyan-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Current (A)</span>
          </button>

          <button
            onClick={() => setActiveMetric('soc')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeMetric === 'soc' ? 'bg-emerald-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>SOC (%)</span>
          </button>

          <button
            onClick={() => setActiveMetric('deltaMv')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
              activeMetric === 'deltaMv' ? 'bg-purple-600 text-white shadow-sm' : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Delta (mV)</span>
          </button>
        </div>
      </div>

      {/* SVG Chart Surface */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <span
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: metricConfig.color }}
            />
            <h3 className="text-sm font-bold text-white tracking-wide">
              {metricConfig.label} Live Curve
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              [Unit: {metricConfig.unit}]
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleExportCsv}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs flex items-center gap-1 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export CSV</span>
            </button>
            <button
              onClick={clearHistory}
              className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-400 hover:text-red-400 text-xs flex items-center gap-1 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Clear</span>
            </button>
          </div>
        </div>

        {/* SVG Drawing Canvas */}
        <div className="w-full overflow-hidden">
          <svg
            viewBox={`0 0 ${svgWidth} ${svgHeight}`}
            className="w-full h-auto select-none overflow-visible"
          >
            <defs>
              <linearGradient id="redGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ef4444" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#ef4444" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="cyanGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#06b6d4" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#06b6d4" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="emeraldGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#10b981" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#10b981" stopOpacity="0.0" />
              </linearGradient>
              <linearGradient id="purpleGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#a855f7" stopOpacity="0.4" />
                <stop offset="100%" stopColor="#a855f7" stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Grid lines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio, idx) => {
              const y = padding.top + ratio * graphHeight;
              return (
                <line
                  key={idx}
                  x1={padding.left}
                  y1={y}
                  x2={padding.left + graphWidth}
                  y2={y}
                  stroke="#1e293b"
                  strokeWidth="1"
                  strokeDasharray="4 4"
                />
              );
            })}

            {/* Area Fill */}
            {points.length > 1 && (
              <path
                d={areaD}
                fill={`url(#${metricConfig.gradient})`}
              />
            )}

            {/* Stroke Line */}
            {points.length > 1 && (
              <path
                d={pathD}
                fill="none"
                stroke={metricConfig.color}
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Latest point pulse */}
            {points.length > 0 && (
              <g>
                <circle
                  cx={points[points.length - 1].x}
                  cy={points[points.length - 1].y}
                  r="5"
                  fill={metricConfig.color}
                  className="animate-ping opacity-75"
                />
                <circle
                  cx={points[points.length - 1].x}
                  cy={points[points.length - 1].y}
                  r="4"
                  fill="#ffffff"
                  stroke={metricConfig.color}
                  strokeWidth="2"
                />
              </g>
            )}

            {/* X Axis Time Labels */}
            {points.length > 0 && (
              <>
                <text
                  x={padding.left}
                  y={svgHeight - 12}
                  fill="#64748b"
                  fontSize="11"
                  fontFamily="monospace"
                >
                  {points[0].time}
                </text>
                <text
                  x={padding.left + graphWidth}
                  y={svgHeight - 12}
                  fill="#64748b"
                  fontSize="11"
                  fontFamily="monospace"
                  textAnchor="end"
                >
                  {points[points.length - 1].time}
                </text>
              </>
            )}
          </svg>
        </div>
      </div>

      {/* Recorded Statistics Summary Cards */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-semibold">Min / Max Pack Voltage</span>
          <div className="text-xl font-bold font-mono text-white mt-1">
            {stats.minV.toFixed(2)} - {stats.maxV.toFixed(2)} V
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-semibold">Peak Current Range</span>
          <div className="text-xl font-bold font-mono text-white mt-1">
            {stats.minI.toFixed(1)}A / +{stats.maxI.toFixed(1)}A
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-semibold">Max Cell Delta &Delta;V</span>
          <div className="text-xl font-bold font-mono text-white mt-1">
            {stats.maxDelta} mV
          </div>
        </div>

        <div className="bg-slate-900 border border-slate-800 rounded-xl p-4">
          <span className="text-[11px] text-slate-400 uppercase font-semibold">Current State</span>
          <div className="text-xl font-bold font-mono text-emerald-400 mt-1">
            {state.soc.toFixed(1)}% &bull; {state.voltage.toFixed(2)}V
          </div>
        </div>
      </div>
    </div>
  );
};
