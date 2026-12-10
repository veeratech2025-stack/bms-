import React, { useEffect, useState } from 'react';
import { useBMS } from '../context/BMSContext';
import { BMSBrandId } from '../types/bms';
import { ManualBMSInput, stateToManualInput } from '../utils/bms-input';
import { PACK_PRESETS } from '../utils/bms-math';
import { BMS_BRANDS } from '../utils/bms-profiles';
import {
  CornerDownLeft,
  Keyboard,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  ChevronDown,
  ChevronUp,
  Car,
} from 'lucide-react';

const CELLS_PER_MODULE = 24;

export const ManualInputPanel: React.FC = () => {
  const {
    state,
    params,
    applyManualData,
    applyPackPreset,
    activePresetId,
    activeBrandId,
    activeBrand,
    selectBrand,
    lastManualUpdateAt,
  } = useBMS();

  const [form, setForm] = useState<ManualBMSInput>(() => stateToManualInput(state));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [cellModuleIdx, setCellModuleIdx] = useState<number>(0);
  const [feedback, setFeedback] = useState<{
    type: 'success' | 'alarm' | 'error';
    text: string;
  } | null>(null);

  // Sync form inputs whenever the user switches pack presets or cell counts
  useEffect(() => {
    setForm(stateToManualInput(state));
    setCellModuleIdx(0);
    setErrors({});
  }, [activePresetId, params.cellCount, params.chemistry]);

  const evPresets = PACK_PRESETS.filter((p) => p.category === 'ev');
  const essPresets = PACK_PRESETS.filter((p) => p.category === 'ess');
  const lightEvPresets = PACK_PRESETS.filter((p) => p.category === 'light_ev');
  const uavPresets = PACK_PRESETS.filter((p) => p.category === 'uav');

  const isHvEv = params.cellCount >= 80;
  const totalModules = Math.ceil(params.cellCount / CELLS_PER_MODULE);
  const moduleStart = cellModuleIdx * CELLS_PER_MODULE;
  const moduleEnd = Math.min(params.cellCount, moduleStart + CELLS_PER_MODULE);

  const handleBrandChange = (brandId: BMSBrandId) => {
    selectBrand(brandId);
    const chosen = BMS_BRANDS.find((b) => b.id === brandId);
    if (chosen) {
      setFeedback({
        type: 'success',
        text: `Switched BMS platform to ${chosen.fullName} (${chosen.topology} • ${chosen.balancingSpec} • ${chosen.defaultProtocol}).`,
      });
    }
  };

  const handlePresetChange = (presetId: string) => {
    const preset = PACK_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    applyPackPreset(preset);
    setFeedback({
      type: 'success',
      text: `Loaded ${preset.label} (${preset.voltageLabel} / ${preset.capacityAh}Ah • ${preset.energyKwh} kWh • Max ${preset.chargeOcpA}A Chg / ${preset.dischargeOcpA}A Dsg). Adjust values and click Enter.`,
    });
  };

  const handleFieldChange = (field: keyof ManualBMSInput, value: string) => {
    setForm((prev) => ({
      ...prev,
      [field]: value,
    }));
    if (errors[field]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
  };

  const handleCellChange = (index: number, value: string) => {
    setForm((prev) => {
      const nextCells = [...(prev.cellVoltages || state.cellVoltages.map((v) => v.toFixed(3)))];
      nextCells[index] = value;

      const parsed = nextCells.map((c) => Number(c));
      const allNumeric = parsed.every((n) => Number.isFinite(n) && n > 0);
      const sum = allNumeric ? parsed.reduce((a, b) => a + b, 0).toFixed(2) : prev.packVoltage;

      return {
        ...prev,
        cellVoltages: nextCells,
        packVoltage: sum,
      };
    });

    const errKey = `cell_${index}`;
    if (errors[errKey]) {
      setErrors((prev) => {
        const next = { ...prev };
        delete next[errKey];
        return next;
      });
    }
  };

  const handleSyncFromLive = () => {
    setForm(stateToManualInput(state));
    setErrors({});
    setFeedback(null);
  };

  const handleToggleCustomCells = () => {
    setForm((prev) => ({
      ...prev,
      useCustomCells: !prev.useCustomCells,
      cellVoltages:
        prev.cellVoltages && prev.cellVoltages.length === params.cellCount
          ? prev.cellVoltages
          : state.cellVoltages.map((v) => v.toFixed(3)),
    }));
    setErrors({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const result = applyManualData(form);

    if (!result.valid) {
      setErrors(result.errors);
      setFeedback({
        type: 'error',
        text: 'Please fix the highlighted fields before pressing Enter.',
      });
      return;
    }

    setErrors({});

    if (result.nextState?.cellVoltages) {
      setForm((prev) => ({
        ...prev,
        packVoltage: (result.nextState?.voltage ?? state.voltage).toFixed(2),
        cellVoltages: result.nextState!.cellVoltages!.map((v) => v.toFixed(3)),
      }));
    }

    const alarmCount = result.nextState?.activeAlarms?.length ?? 0;
    if (alarmCount > 0) {
      setFeedback({
        type: 'alarm',
        text: `Data entered — ${alarmCount} protection alarm${alarmCount > 1 ? 's' : ''} triggered!`,
      });
    } else {
      setFeedback({
        type: 'success',
        text: 'BMS data applied successfully.',
      });
    }
  };

  const inputBaseClass =
    'w-full bg-slate-950/90 border rounded-lg px-2.5 py-2 text-sm text-white font-mono focus:outline-none focus:ring-2 transition-colors';

  const getFieldClass = (key: string) =>
    `${inputBaseClass} ${
      errors[key]
        ? 'border-red-500 focus:border-red-500 focus:ring-red-500/30'
        : 'border-slate-700 focus:border-red-500 focus:ring-red-500/20'
    }`;

  return (
    <section
      aria-label="Manual BMS Data Input"
      className="bg-slate-900 border border-slate-800 rounded-2xl p-4 sm:p-5 shadow-xl"
    >
      <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 mb-4">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/30 text-red-400 flex items-center justify-center shrink-0">
            {isHvEv ? <Car className="w-4 h-4" /> : <Keyboard className="w-4 h-4" />}
          </div>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm sm:text-base font-bold text-white tracking-wide">
                Manual BMS Data Input
              </h2>
              <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold border ${activeBrand.accentBorder} ${activeBrand.accentText} bg-slate-950`}>
                {activeBrand.shortName} &bull; {activeBrand.balancingSpec}
              </span>
              {isHvEv && (
                <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40">
                  HV EV PACK
                </span>
              )}
              {lastManualUpdateAt && (
                <span className="text-[11px] font-mono text-slate-400">
                  Last entered: {lastManualUpdateAt}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Choose any <strong className="text-slate-200">BMS Platform</strong> &amp; <strong className="text-slate-200">Battery Pack (12V–900V)</strong>, enter data, and click <strong className="text-slate-200">Enter</strong>.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Prominent BMS Brand Selector */}
          <div>
            <label htmlFor="bms-brand-select" className="sr-only">
              Select BMS Brand
            </label>
            <select
              id="bms-brand-select"
              value={activeBrandId}
              onChange={(e) => handleBrandChange(e.target.value as BMSBrandId)}
              className="bg-slate-950 border border-slate-700 hover:border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:outline-none focus:border-red-500 max-w-[190px]"
            >
              {BMS_BRANDS.map((brand) => (
                <option key={brand.id} value={brand.id}>
                  {brand.shortName} ({brand.topology.split(' ')[0]})
                </option>
              ))}
            </select>
          </div>

          {/* Battery Pack Architecture Selector */}
          <div>
            <label htmlFor="bms-pack-preset" className="sr-only">
              Select Battery Pack
            </label>
            <select
              id="bms-pack-preset"
              value={activePresetId}
              onChange={(e) => handlePresetChange(e.target.value)}
              className="bg-slate-950 border border-slate-700 hover:border-slate-600 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:outline-none focus:border-red-500 max-w-[230px] sm:max-w-[260px]"
            >
              <optgroup label="EV Car & Commercial HV Packs (300V – 900V)">
                {evPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} • {p.energyKwh}kWh • {p.dischargeOcpA}A
                  </option>
                ))}
              </optgroup>
              <optgroup label="Solar ESS & Grid BESS Storage (48V – 384V)">
                {essPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} • {p.energyKwh}kWh
                  </option>
                ))}
              </optgroup>
              <optgroup label="Light EV, E-Moto, Forklift & Marine (12V – 144V)">
                {lightEvPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} • {p.capacityAh}Ah
                  </option>
                ))}
              </optgroup>
              <optgroup label="UAV / Drone & High-C Robotics (22V – 44V)">
                {uavPresets.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} • {p.dischargeOcpA}A
                  </option>
                ))}
              </optgroup>
              {activePresetId === 'custom' && (
                <option value="custom">
                  Custom ({params.cellCount}S {params.chemistry})
                </option>
              )}
            </select>
          </div>

          <button
            type="button"
            onClick={handleToggleCustomCells}
            aria-expanded={Boolean(form.useCustomCells)}
            className={`px-3 py-1.5 rounded-lg border text-xs font-medium flex items-center gap-1.5 transition-colors ${
              form.useCustomCells
                ? 'bg-red-600/20 border-red-500/40 text-red-300'
                : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
            }`}
          >
            <span>Edit {params.cellCount}S Cells</span>
            {form.useCustomCells ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          <button
            type="button"
            onClick={handleSyncFromLive}
            title="Reload current live BMS readings into inputs"
            className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sync</span>
          </button>
        </div>
      </div>

      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Core Pack Telemetry Inputs */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {/* Pack Voltage */}
          <div>
            <label
              htmlFor="bms-input-voltage"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              Pack Voltage (V)
            </label>
            <input
              id="bms-input-voltage"
              type="number"
              step="0.01"
              disabled={Boolean(form.useCustomCells)}
              value={form.packVoltage}
              onChange={(e) => handleFieldChange('packVoltage', e.target.value)}
              placeholder={isHvEv ? '300 - 900V' : 'e.g. 53.30'}
              className={`${getFieldClass('packVoltage')} ${
                form.useCustomCells ? 'opacity-60 cursor-not-allowed' : ''
              }`}
            />
            {errors.packVoltage && (
              <p className="text-[11px] text-red-400 mt-1">{errors.packVoltage}</p>
            )}
          </div>

          {/* Pack Current */}
          <div>
            <label
              htmlFor="bms-input-current"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              Pack Current (A)
            </label>
            <input
              id="bms-input-current"
              type="number"
              step="0.1"
              value={form.current}
              onChange={(e) => handleFieldChange('current', e.target.value)}
              placeholder={isHvEv ? '+Chg / -Dsg (e.g. -350)' : '+Chg / -Dsg'}
              className={getFieldClass('current')}
            />
            {errors.current && (
              <p className="text-[11px] text-red-400 mt-1">{errors.current}</p>
            )}
          </div>

          {/* State of Charge */}
          <div>
            <label
              htmlFor="bms-input-soc"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              State of Charge (%)
            </label>
            <input
              id="bms-input-soc"
              type="number"
              step="0.1"
              value={form.soc}
              onChange={(e) => handleFieldChange('soc', e.target.value)}
              placeholder="0 - 100"
              className={getFieldClass('soc')}
            />
            {errors.soc && (
              <p className="text-[11px] text-red-400 mt-1">{errors.soc}</p>
            )}
          </div>

          {/* Battery SOH */}
          <div>
            <label
              htmlFor="bms-input-soh"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              Battery SOH (%)
            </label>
            <input
              id="bms-input-soh"
              type="number"
              step="1"
              value={form.soh}
              onChange={(e) => handleFieldChange('soh', e.target.value)}
              placeholder="0 - 100"
              className={getFieldClass('soh')}
            />
            {errors.soh && (
              <p className="text-[11px] text-red-400 mt-1">{errors.soh}</p>
            )}
          </div>

          {/* Cycles */}
          <div>
            <label
              htmlFor="bms-input-cycles"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              Cycle Count
            </label>
            <input
              id="bms-input-cycles"
              type="number"
              step="1"
              value={form.cycles}
              onChange={(e) => handleFieldChange('cycles', e.target.value)}
              placeholder="e.g. 124"
              className={getFieldClass('cycles')}
            />
            {errors.cycles && (
              <p className="text-[11px] text-red-400 mt-1">{errors.cycles}</p>
            )}
          </div>

          {/* T1 MOS Temp */}
          <div>
            <label
              htmlFor="bms-input-t1"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              T1 MOS Temp (°C)
            </label>
            <input
              id="bms-input-t1"
              type="number"
              step="0.1"
              value={form.t1Mos}
              onChange={(e) => handleFieldChange('t1Mos', e.target.value)}
              placeholder="e.g. 31.5"
              className={getFieldClass('t1Mos')}
            />
            {errors.t1Mos && (
              <p className="text-[11px] text-red-400 mt-1">{errors.t1Mos}</p>
            )}
          </div>

          {/* T2 Cell Probe 1 */}
          <div>
            <label
              htmlFor="bms-input-t2"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              T2 Cell 1 (°C)
            </label>
            <input
              id="bms-input-t2"
              type="number"
              step="0.1"
              value={form.t2Battery1}
              onChange={(e) => handleFieldChange('t2Battery1', e.target.value)}
              placeholder="e.g. 25.2"
              className={getFieldClass('t2Battery1')}
            />
            {errors.t2Battery1 && (
              <p className="text-[11px] text-red-400 mt-1">{errors.t2Battery1}</p>
            )}
          </div>

          {/* T3 Cell Probe 2 */}
          <div>
            <label
              htmlFor="bms-input-t3"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              T3 Cell 2 (°C)
            </label>
            <input
              id="bms-input-t3"
              type="number"
              step="0.1"
              value={form.t3Battery2}
              onChange={(e) => handleFieldChange('t3Battery2', e.target.value)}
              placeholder="e.g. 25.8"
              className={getFieldClass('t3Battery2')}
            />
            {errors.t3Battery2 && (
              <p className="text-[11px] text-red-400 mt-1">{errors.t3Battery2}</p>
            )}
          </div>

          {/* T4 Ambient */}
          <div>
            <label
              htmlFor="bms-input-t4"
              className="block text-[11px] font-semibold text-slate-300 uppercase tracking-wide mb-1"
            >
              T4 Ambient (°C)
            </label>
            <input
              id="bms-input-t4"
              type="number"
              step="0.1"
              value={form.t4Ambient}
              onChange={(e) => handleFieldChange('t4Ambient', e.target.value)}
              placeholder="e.g. 24.0"
              className={getFieldClass('t4Ambient')}
            />
            {errors.t4Ambient && (
              <p className="text-[11px] text-red-400 mt-1">{errors.t4Ambient}</p>
            )}
          </div>

          {/* Primary Enter Button */}
          <div className="col-span-2 sm:col-span-1 flex flex-col justify-end">
            <button
              type="submit"
              className="w-full h-[38px] px-4 rounded-lg bg-red-600 hover:bg-red-500 active:bg-red-700 text-white font-bold text-sm tracking-wide flex items-center justify-center gap-2 shadow-lg shadow-red-600/30 transition-all cursor-pointer"
            >
              <span>Enter</span>
              <CornerDownLeft className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Optional Individual Cell Voltages Entry Grid (Module-grouped for HV EV packs) */}
        {form.useCustomCells && (
          <div className="pt-3 border-t border-slate-800 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-200 uppercase tracking-wider">
                Individual Cell Voltages (V) — Sum sets Pack Voltage
              </span>
              <span className="text-[11px] font-mono text-slate-400">
                Range: 1.000 V – 4.600 V
              </span>
            </div>

            {totalModules > 1 && (
              <div className="flex items-center gap-1.5 flex-wrap">
                {Array.from({ length: totalModules }, (_, mIdx) => {
                  const startNum = mIdx * CELLS_PER_MODULE + 1;
                  const endNum = Math.min(params.cellCount, (mIdx + 1) * CELLS_PER_MODULE);
                  return (
                    <button
                      type="button"
                      key={mIdx}
                      onClick={() => setCellModuleIdx(mIdx)}
                      className={`px-2 py-1 rounded-md text-[11px] font-mono transition-colors ${
                        cellModuleIdx === mIdx
                          ? 'bg-red-600 text-white font-bold'
                          : 'bg-slate-800 text-slate-300 hover:bg-slate-700 border border-slate-700'
                      }`}
                    >
                      Mod {mIdx + 1} ({startNum}-{endNum})
                    </button>
                  );
                })}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-8 gap-2">
              {(form.cellVoltages || []).slice(moduleStart, moduleEnd).map((val, offset) => {
                const idx = moduleStart + offset;
                return (
                  <div key={idx}>
                    <label
                      htmlFor={`bms-cell-input-${idx}`}
                      className="block text-[10px] font-mono text-slate-400 mb-0.5"
                    >
                      Cell {(idx + 1).toString().padStart(2, '0')}
                    </label>
                    <input
                      id={`bms-cell-input-${idx}`}
                      type="number"
                      step="0.001"
                      value={val}
                      onChange={(e) => handleCellChange(idx, e.target.value)}
                      className={`w-full bg-slate-950 border rounded-md px-2 py-1.5 text-xs text-white font-mono focus:outline-none ${
                        errors[`cell_${idx}`]
                          ? 'border-red-500'
                          : 'border-slate-700 focus:border-red-500'
                      }`}
                    />
                    {errors[`cell_${idx}`] && (
                      <p className="text-[10px] text-red-400 mt-0.5">{errors[`cell_${idx}`]}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Inline Feedback Status */}
        {feedback && (
          <div
            role={feedback.type === 'error' || feedback.type === 'alarm' ? 'alert' : 'status'}
            className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center gap-2 ${
              feedback.type === 'success'
                ? 'bg-emerald-950/40 border-emerald-500/40 text-emerald-300'
                : feedback.type === 'alarm'
                ? 'bg-amber-950/40 border-amber-500/50 text-amber-300'
                : 'bg-red-950/40 border-red-500/50 text-red-300'
            }`}
          >
            {feedback.type === 'success' ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
            )}
            <span>{feedback.text}</span>
          </div>
        )}
      </form>
    </section>
  );
};
