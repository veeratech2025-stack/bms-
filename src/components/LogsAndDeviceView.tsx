import React, { useState } from 'react';
import { useBMS } from '../context/BMSContext';
import {
  Cpu,
  Radio,
  FileText,
  Download,
  Trash2,
  RefreshCw,
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  RotateCcw,
  Zap
} from 'lucide-react';

export const LogsAndDeviceView: React.FC = () => {
  const { state, logs, activeBrand } = useBMS();
  const [filterType, setFilterType] = useState<'all' | 'alarm' | 'warning' | 'switch'>('all');
  const [isCheckingFw, setIsCheckingFw] = useState(false);
  const [fwMessage, setFwMessage] = useState<string | null>(null);

  const filteredLogs = logs.filter((log) => {
    if (filterType === 'all') return true;
    return log.type === filterType;
  });

  const handleCheckFirmware = () => {
    setIsCheckingFw(true);
    setFwMessage(null);
    setTimeout(() => {
      setIsCheckingFw(false);
      setFwMessage(`${activeBrand.fullName} firmware is up-to-date (${state.deviceInfo.softwareVersion} Stable)`);
      setTimeout(() => setFwMessage(null), 4000);
    }, 1000);
  };

  const handleExportLogs = () => {
    const text = logs.map((l) => `[${l.timestamp}] [${l.type.toUpperCase()}] ${l.message}`).join('\n');
    const blob = new Blob([text], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeBrand.id}_bms_event_logs_${new Date().toISOString().slice(0, 10)}.log`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Device Info & Specs Card */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4 pb-3 border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className={`w-10 h-10 rounded-xl ${activeBrand.accentBg} text-white flex items-center justify-center font-bold`}>
              <Cpu className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
                {activeBrand.fullName} Hardware &amp; Device Profile
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Model: {state.deviceInfo.model} &bull; S/N: {state.deviceInfo.serialNumber}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={handleCheckFirmware}
              disabled={isCheckingFw}
              className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCheckingFw ? 'animate-spin text-red-400' : ''}`} />
              <span>Check Firmware OTA</span>
            </button>
          </div>
        </div>

        {fwMessage && (
          <div className="mb-4 bg-emerald-950/40 border border-emerald-500/40 rounded-xl p-3 text-xs text-emerald-300 flex items-center gap-2 font-medium">
            <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            <span>{fwMessage}</span>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Controller Name</span>
            <div className="font-bold text-white font-mono mt-0.5 truncate">{state.deviceInfo.name}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">BMS Topology</span>
            <div className="font-bold text-amber-300 font-mono mt-0.5 truncate">{state.deviceInfo.topology}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Balancing Stage</span>
            <div className="font-bold text-cyan-300 font-mono mt-0.5 truncate">{state.deviceInfo.balancingSpec}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Switch Architecture</span>
            <div className="font-bold text-white font-mono mt-0.5">{state.deviceInfo.switchArchitecture}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Hardware Rev</span>
            <div className="font-bold text-white font-mono mt-0.5">{state.deviceInfo.hardwareVersion}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Firmware SW</span>
            <div className="font-bold text-emerald-400 font-mono mt-0.5">{state.deviceInfo.softwareVersion}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Comm Interface</span>
            <div className="font-bold text-blue-400 font-mono mt-0.5">{state.deviceInfo.protocol}</div>
          </div>

          <div className="bg-slate-800/60 p-3 rounded-xl border border-slate-800">
            <span className="text-slate-400 text-[10px] uppercase font-semibold">Signal / Build Date</span>
            <div className="font-bold text-white font-mono mt-0.5">{state.deviceInfo.rssi} dBm &bull; {state.deviceInfo.productionDate}</div>
          </div>
        </div>
      </div>

      {/* Event Logs Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <FileText className="w-4 h-4 text-red-500" />
            <h3 className="text-sm font-bold text-white tracking-wide">
              BMS System Event & Protection Log History
            </h3>
            <span className="text-xs text-slate-400 font-mono">
              ({logs.length} events)
            </span>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Filter buttons */}
            <div className="flex items-center gap-1 bg-slate-800 p-1 rounded-xl text-xs">
              <button
                onClick={() => setFilterType('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'all' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                All
              </button>
              <button
                onClick={() => setFilterType('alarm')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'alarm' ? 'bg-red-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Alarms
              </button>
              <button
                onClick={() => setFilterType('warning')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'warning' ? 'bg-amber-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Warnings
              </button>
              <button
                onClick={() => setFilterType('switch')}
                className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                  filterType === 'switch' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Switches
              </button>
            </div>

            <button
              onClick={handleExportLogs}
              className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs flex items-center gap-1 border border-slate-700 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Export</span>
            </button>
          </div>
        </div>

        <div className="max-h-96 overflow-y-auto divide-y divide-slate-800 font-mono text-xs">
          {filteredLogs.length === 0 ? (
            <div className="p-8 text-center text-slate-500">
              No events found for selected filter
            </div>
          ) : (
            filteredLogs.map((log) => (
              <div
                key={log.id}
                className="p-3 px-4 flex items-start gap-3 hover:bg-slate-800/40 transition-colors"
              >
                <span className="text-slate-400 shrink-0 select-none">
                  [{log.timestamp}]
                </span>

                <span
                  className={`px-1.5 py-0.2 rounded text-[10px] font-bold uppercase shrink-0 ${
                    log.type === 'alarm'
                      ? 'bg-red-600/20 text-red-400 border border-red-500/30'
                      : log.type === 'warning'
                      ? 'bg-amber-600/20 text-amber-400 border border-amber-500/30'
                      : log.type === 'switch'
                      ? 'bg-blue-600/20 text-blue-400 border border-blue-500/30'
                      : 'bg-slate-800 text-slate-300'
                  }`}
                >
                  {log.type}
                </span>

                <p className="text-slate-200 font-sans flex-1 break-words">
                  {log.message}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
