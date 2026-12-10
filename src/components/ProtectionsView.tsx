import React from 'react';
import { useBMS } from '../context/BMSContext';
import { computeCellStats } from '../utils/bms-math';
import {
  ShieldAlert,
  ShieldCheck,
  AlertTriangle,
  RotateCcw,
  Zap,
  Flame,
  ThermometerSnowflake,
  Activity,
  CheckCircle2,
  XCircle
} from 'lucide-react';

export const ProtectionsView: React.FC = () => {
  const { state, params, clearAlarms, injectFault } = useBMS();
  const stats = computeCellStats(state.cellVoltages);
  const maxBattTemp = Math.max(state.temperatures.t2Battery1, state.temperatures.t3Battery2);
  const minBattTemp = Math.min(state.temperatures.t2Battery1, state.temperatures.t3Battery2);

  const protectionMatrix = [
    {
      id: 'COVP',
      code: 'E01-COVP',
      name: 'Cell Over-Voltage Protection (COVP)',
      currentVal: `${stats.maxVoltage.toFixed(3)} V (Cell #${stats.maxIndex + 1})`,
      threshold: `>= ${params.cellOverVoltageProtect.toFixed(3)} V`,
      release: `< ${params.cellOverVoltageRelease.toFixed(3)} V`,
      isTripped: stats.maxVoltage >= params.cellOverVoltageProtect,
      cutsMos: 'Charge MOS',
      description: 'Protects cells against plating and thermal runaway from overcharge.',
    },
    {
      id: 'CUVP',
      code: 'E02-CUVP',
      name: 'Cell Under-Voltage Protection (CUVP)',
      currentVal: `${stats.minVoltage.toFixed(3)} V (Cell #${stats.minIndex + 1})`,
      threshold: `<= ${params.cellUnderVoltageProtect.toFixed(3)} V`,
      release: `> ${params.cellUnderVoltageRelease.toFixed(3)} V`,
      isTripped: stats.minVoltage <= params.cellUnderVoltageProtect,
      cutsMos: 'Discharge MOS',
      description: 'Prevents copper dissolution and internal cell shorting from deep discharge.',
    },
    {
      id: 'POVP',
      code: 'E03-POVP',
      name: 'Pack Over-Voltage Protection',
      currentVal: `${state.voltage.toFixed(2)} V`,
      threshold: `>= ${params.packOverVoltageProtect.toFixed(2)} V`,
      release: 'N/A',
      isTripped: state.voltage >= params.packOverVoltageProtect,
      cutsMos: 'Charge MOS',
      description: 'Overall pack string voltage ceiling cutoff.',
    },
    {
      id: 'PUVP',
      code: 'E04-PUVP',
      name: 'Pack Under-Voltage Protection',
      currentVal: `${state.voltage.toFixed(2)} V`,
      threshold: `<= ${params.packUnderVoltageProtect.toFixed(2)} V`,
      release: 'N/A',
      isTripped: state.voltage <= params.packUnderVoltageProtect,
      cutsMos: 'Discharge MOS',
      description: 'Overall pack string voltage floor cutoff.',
    },
    {
      id: 'COCP',
      code: 'E05-COCP',
      name: 'Charge Overcurrent Protection (CHG OCP)',
      currentVal: state.current > 0 ? `${state.current.toFixed(1)} A` : '0.0 A',
      threshold: `> ${params.chargeOverCurrentProtect} A`,
      release: 'Automatic when current drops',
      isTripped: state.current > params.chargeOverCurrentProtect,
      cutsMos: 'Charge MOS',
      description: 'Prevents excessive charging current exceeding pack C-rate limits.',
    },
    {
      id: 'DOCP',
      code: 'E06-DOCP',
      name: 'Discharge Overcurrent Protection (DSG OCP)',
      currentVal: state.current < 0 ? `${Math.abs(state.current).toFixed(1)} A` : '0.0 A',
      threshold: `> ${params.dischargeOverCurrentProtect} A`,
      release: '30s delay or load removal',
      isTripped: state.current < -params.dischargeOverCurrentProtect,
      cutsMos: 'Discharge MOS',
      description: 'Protects battery and wiring against sustained high inverter or motor draw.',
    },
    {
      id: 'CHG_OTP',
      code: 'E07-CHG_OTP',
      name: 'Charge High-Temperature Protection',
      currentVal: `${maxBattTemp.toFixed(1)} °C`,
      threshold: `>= ${params.chargeHighTempProtect} °C`,
      release: `< ${params.chargeHighTempRelease} °C`,
      isTripped: state.current > 0.5 && maxBattTemp >= params.chargeHighTempProtect,
      cutsMos: 'Charge MOS',
      description: 'Terminates charging when cell temperature exceeds safe thermal limits.',
    },
    {
      id: 'DSG_OTP',
      code: 'E08-DSG_OTP',
      name: 'Discharge High-Temperature Protection',
      currentVal: `${maxBattTemp.toFixed(1)} °C`,
      threshold: `>= ${params.dischargeHighTempProtect} °C`,
      release: `< ${params.dischargeHighTempRelease} °C`,
      isTripped: state.current < -0.5 && maxBattTemp >= params.dischargeHighTempProtect,
      cutsMos: 'Discharge MOS',
      description: 'Terminates load output if cells overheat under sustained discharge.',
    },
    {
      id: 'CHG_LTP',
      code: 'E09-CHG_LTP',
      name: 'Charge Low-Temperature Protection (Freeze)',
      currentVal: `${minBattTemp.toFixed(1)} °C`,
      threshold: `<= ${params.chargeLowTempProtect} °C`,
      release: `> ${params.chargeLowTempRelease} °C`,
      isTripped: state.current > 0.5 && minBattTemp <= params.chargeLowTempProtect,
      cutsMos: 'Charge MOS',
      description: 'Vital for LiFePO4: prohibits charging below 0°C to prevent dendrite shorting.',
    },
    {
      id: 'MOS_OTP',
      code: 'E10-MOS_OTP',
      name: 'MOSFET Overheat Protection',
      currentVal: `${state.temperatures.t1Mos.toFixed(1)} °C`,
      threshold: `>= ${params.mosHighTempProtect} °C`,
      release: '< 70 °C',
      isTripped: state.temperatures.t1Mos >= params.mosHighTempProtect,
      cutsMos: 'Both MOS',
      description: 'Prevents thermal destruction of power FET switches on the BMS PCB.',
    },
    {
      id: 'IMBAL',
      code: 'W11-IMBAL',
      name: 'Cell High Imbalance Warning',
      currentVal: `${stats.deltaMilliVolts} mV`,
      threshold: '>= 90 mV',
      release: '< 40 mV',
      isTripped: stats.deltaMilliVolts >= 90,
      cutsMos: 'Warning Only',
      description: 'Warns that one or more cells have degraded or require active balancing.',
    },
  ];

  return (
    <div className="space-y-6">
      {/* Top Banner: Status + Reset Button */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div
              className={`w-12 h-12 rounded-xl flex items-center justify-center ${
                state.activeAlarms.length > 0
                  ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                  : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
              }`}
            >
              {state.activeAlarms.length > 0 ? (
                <ShieldAlert className="w-6 h-6 animate-pulse" />
              ) : (
                <ShieldCheck className="w-6 h-6" />
              )}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-bold text-white tracking-wide">
                  Veeratech Multi-Tier Protection Status
                </h2>
                <span
                  className={`px-2 py-0.5 rounded text-xs font-semibold ${
                    state.activeAlarms.length > 0
                      ? 'bg-red-500/20 text-red-400 border border-red-500/40'
                      : 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30'
                  }`}
                >
                  {state.activeAlarms.length > 0
                    ? `${state.activeAlarms.length} FAULT(S) ACTIVE`
                    : 'ALL PROTECTIONS ARMED & NORMAL'}
                </span>
              </div>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Hardware interlocks monitor cell voltages, current shunt, and 4x NTC thermal probes continuously.
              </p>
            </div>
          </div>

          {state.activeAlarms.length > 0 && (
            <button
              onClick={clearAlarms}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-lg shadow-red-600/20 self-start sm:self-auto"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Acknowledge & Clear Alarms</span>
            </button>
          )}
        </div>
      </div>

      {/* Active Faults Callout (if any are tripped) */}
      {state.activeAlarms.length > 0 && (
        <div className="bg-red-950/30 border border-red-500/40 rounded-2xl p-5 space-y-3">
          <h3 className="text-sm font-bold text-red-400 uppercase tracking-wider flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-red-400" />
            Active Protection Faults Requiring Attention
          </h3>
          <div className="space-y-2">
            {state.activeAlarms.map((alarm, idx) => (
              <div
                key={idx}
                className="bg-slate-900/90 border border-red-500/30 rounded-xl p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-red-600 text-white">
                      {alarm.code}
                    </span>
                    <h4 className="font-bold text-sm text-white">{alarm.title}</h4>
                    <span className="text-xs text-slate-400 font-mono">[{alarm.timestamp}]</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-1">{alarm.description}</p>
                </div>
                {alarm.triggerValue && (
                  <div className="text-right font-mono text-xs text-red-400 shrink-0">
                    <div>Triggered at: <strong>{alarm.triggerValue}</strong></div>
                    <div className="text-slate-400">Limit: {alarm.thresholdValue}</div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Protection Limits Matrix Table */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-xl">
        <div className="p-4 border-b border-slate-800 flex items-center justify-between">
          <h3 className="text-sm font-bold text-white tracking-wide">
            Veeratech Protection Safety Matrix (Hardware Thresholds)
          </h3>
          <span className="text-xs text-slate-400 font-mono">
            Auto-trip response &lt; 20ms
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-800/60 text-slate-400 font-mono uppercase text-[11px] border-b border-slate-800">
                <th className="py-3 px-4">Protection Name</th>
                <th className="py-3 px-4">Current Value</th>
                <th className="py-3 px-4">Trip Threshold</th>
                <th className="py-3 px-4">Release Condition</th>
                <th className="py-3 px-4">Action</th>
                <th className="py-3 px-4 text-center">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 font-mono">
              {protectionMatrix.map((item) => (
                <tr
                  key={item.id}
                  className={`hover:bg-slate-800/40 transition-colors ${
                    item.isTripped ? 'bg-red-950/20' : ''
                  }`}
                >
                  <td className="py-3 px-4 font-sans font-semibold text-slate-200">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] text-slate-500 font-mono">{item.code}</span>
                      <span>{item.name}</span>
                    </div>
                  </td>
                  <td className="py-3 px-4 font-bold text-white">{item.currentVal}</td>
                  <td className="py-3 px-4 text-amber-300">{item.threshold}</td>
                  <td className="py-3 px-4 text-slate-400">{item.release}</td>
                  <td className="py-3 px-4">
                    <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-slate-800 text-slate-300 border border-slate-700">
                      {item.cutsMos}
                    </span>
                  </td>
                  <td className="py-3 px-4 text-center">
                    {item.isTripped ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white animate-pulse">
                        <XCircle className="w-3 h-3" /> TRIPPED
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-emerald-500/15 text-emerald-400 border border-emerald-500/30">
                        <CheckCircle2 className="w-3 h-3" /> NORMAL
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Safety Fault Injection Testing Sandbox */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center gap-2 mb-3">
          <Zap className="w-4 h-4 text-amber-400" />
          <h3 className="font-bold text-sm text-white">
            BMS Protection Simulation & Fault Injection Sandbox
          </h3>
        </div>
        <p className="text-xs text-slate-400 mb-4">
          Test how the Veeratech BMS immediately detects anomalous conditions, triggers audible buzzer alerts, and executes safe switch gate cutoffs.
        </p>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
          <button
            onClick={() => injectFault('covp')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-red-900/30 hover:border-red-500/40 border border-slate-700 text-left transition-all"
          >
            <div className="text-xs font-bold text-red-400">Trip COVP</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Spike cell over 3.65V</p>
          </button>

          <button
            onClick={() => injectFault('cuvp')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-red-900/30 hover:border-red-500/40 border border-slate-700 text-left transition-all"
          >
            <div className="text-xs font-bold text-red-400">Trip CUVP</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Drop cell below 2.50V</p>
          </button>

          <button
            onClick={() => injectFault('chg_ocp')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-amber-900/30 hover:border-amber-500/40 border border-slate-700 text-left transition-all"
          >
            <div className="text-xs font-bold text-amber-400">Trip CHG OCP</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Charge current surge</p>
          </button>

          <button
            onClick={() => injectFault('dsg_ocp')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-amber-900/30 hover:border-amber-500/40 border border-slate-700 text-left transition-all"
          >
            <div className="text-xs font-bold text-amber-400">Trip DSG OCP</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Discharge overload</p>
          </button>

          <button
            onClick={() => injectFault('freeze')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-blue-900/30 hover:border-blue-500/40 border border-slate-700 text-left transition-all"
          >
            <div className="text-xs font-bold text-cyan-400">Trip Freeze</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Cold temp charge block</p>
          </button>

          <button
            onClick={() => injectFault('thermal_runaway')}
            className="p-2.5 rounded-xl bg-slate-800 hover:bg-red-900/30 hover:border-red-500/40 border border-slate-700 text-left transition-all"
          >
            <div className="text-xs font-bold text-rose-400">MOS Overheat</div>
            <p className="text-[10px] text-slate-400 mt-0.5">Simulate 92°C heatsink</p>
          </button>
        </div>
      </div>
    </div>
  );
};
