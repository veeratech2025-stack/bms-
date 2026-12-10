import React, { useEffect, useState } from 'react';
import { useBMS } from '../context/BMSContext';
import { BMSBrandId, BMSParameters, BatteryChemistry } from '../types/bms';
import {
  PACK_PRESETS,
  PackCategory,
  PackPreset,
  getPresetParameters,
  validateBMSParams,
} from '../utils/bms-math';
import { ALL_CHEMISTRIES, BMS_BRANDS, getBrandProfile } from '../utils/bms-profiles';
import {
  CornerDownLeft,
  RotateCcw,
  Download,
  Upload,
  CheckCircle2,
  AlertTriangle,
  Zap,
  Sliders,
  BatteryCharging,
  Car,
  Cpu,
  Sun,
  Bike,
  Plane
} from 'lucide-react';

export const SettingsView: React.FC = () => {
  const {
    params,
    updateParams,
    resetParamsToDefault,
    applyPackPreset,
    activePresetId,
    activeBrandId,
    activeBrand,
    selectBrand,
    exportConfigJson,
    importConfigJson,
  } = useBMS();

  const [formData, setFormData] = useState<BMSParameters>(params);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [selectedCategory, setSelectedCategory] = useState<'all' | PackCategory>('all');
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [importErrorMsg, setImportErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    setFormData(params);
  }, [params]);

  const filteredPresets =
    selectedCategory === 'all'
      ? PACK_PRESETS
      : PACK_PRESETS.filter((p) => p.category === selectedCategory);

  const handleChange = (field: keyof BMSParameters, value: string | number) => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    setFormData((prev) => ({
      ...prev,
      [field]: isNaN(num) ? value : num,
    }));
  };

  const handleChemistrySelect = (chemistry: BatteryChemistry) => {
    const defaults = getPresetParameters(chemistry, formData.cellCount, {
      totalCapacityAh: formData.totalCapacityAh,
    });
    setFormData(defaults);
  };

  const handleBrandSelect = (brandId: BMSBrandId) => {
    selectBrand(brandId);
    const chosen = getBrandProfile(brandId);
    setSaveSuccessMsg(
      `Switched BMS controller platform to ${chosen.fullName} (${chosen.topology} • ${chosen.balancingSpec} • ${chosen.defaultProtocol})`
    );
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handlePresetSelect = (preset: PackPreset) => {
    applyPackPreset(preset, { switchBrand: false });
    setSaveSuccessMsg(
      `Loaded ${preset.label} (${preset.voltageLabel} / ${preset.capacityAh}Ah • ${preset.energyKwh} kWh • ${preset.chargeOcpA}A Chg / ${preset.dischargeOcpA}A Dsg)`
    );
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const val = validateBMSParams(formData);
    if (!val.valid) {
      setErrors(val.errors);
      return;
    }
    setErrors({});
    updateParams(formData);
    setSaveSuccessMsg(`Parameters successfully written to ${activeBrand.shortName} EEPROM memory!`);
    setTimeout(() => setSaveSuccessMsg(null), 3500);
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content && importConfigJson(content)) {
        setImportErrorMsg(null);
        setSaveSuccessMsg('Configuration imported and applied successfully!');
        setTimeout(() => setSaveSuccessMsg(null), 3000);
      } else {
        setImportErrorMsg('Invalid JSON configuration profile format.');
      }
    };
    reader.readAsText(file);
  };

  const categoryTabs: Array<{ id: 'all' | PackCategory; label: string; count: number; icon: React.ReactNode }> = [
    { id: 'all', label: 'All Packs', count: PACK_PRESETS.length, icon: <Sliders className="w-3.5 h-3.5" /> },
    { id: 'ev', label: 'EV Car (300V–900V)', count: PACK_PRESETS.filter((p) => p.category === 'ev').length, icon: <Car className="w-3.5 h-3.5" /> },
    { id: 'ess', label: 'Solar ESS / BESS', count: PACK_PRESETS.filter((p) => p.category === 'ess').length, icon: <Sun className="w-3.5 h-3.5" /> },
    { id: 'light_ev', label: 'Light EV & Marine', count: PACK_PRESETS.filter((p) => p.category === 'light_ev').length, icon: <Bike className="w-3.5 h-3.5" /> },
    { id: 'uav', label: 'UAV / LiPo', count: PACK_PRESETS.filter((p) => p.category === 'uav').length, icon: <Plane className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="space-y-6">
      {/* Section 1: Prominent BMS Brands & Controller Platforms */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Cpu className="w-5 h-5 text-red-500" />
            <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
              Prominent BMS Brands &amp; Controller Platforms
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            Active: <strong className="text-white">{activeBrand.fullName}</strong> ({activeBrand.topology})
          </span>
        </div>

        <p className="text-xs text-slate-400 mb-4">
          Choose any industry BMS controller architecture — Centralized MOSFET, Active Supercap Equalizer, Master-Slave Automotive HV Contactor, or Distributed CellMon.
        </p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {BMS_BRANDS.map((brand) => {
            const isSelected = activeBrandId === brand.id;
            return (
              <button
                key={brand.id}
                type="button"
                onClick={() => handleBrandSelect(brand.id)}
                className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                  isSelected
                    ? 'bg-red-600/15 border-red-500 text-white ring-1 ring-red-500/30'
                    : 'bg-slate-800/60 border-slate-700/80 text-slate-300 hover:bg-slate-800 hover:border-slate-600'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <span className={`px-2 py-0.5 rounded text-[10px] font-black font-mono text-white ${brand.accentBg}`}>
                      {brand.badgeText}
                    </span>
                    <span className="text-[10px] font-mono text-slate-400">
                      {brand.minCells}S–{brand.maxCells}S
                    </span>
                  </div>
                  <div className="text-xs font-bold text-white">{brand.fullName}</div>
                  <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">{brand.tagline}</p>
                </div>
                <div className="mt-2.5 pt-2 border-t border-slate-700/60 flex items-center justify-between text-[10px] font-mono text-slate-400">
                  <span className="truncate">{brand.balancingSpec}</span>
                  <span className="text-slate-300 shrink-0 ml-1">{brand.defaultProtocol}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Section 2: All Battery Pack Configuration Presets */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
        <div className="flex items-center justify-between mb-3 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Sliders className="w-5 h-5 text-red-500" />
            <h2 className="text-base sm:text-lg font-bold text-white tracking-wide">
              All Battery Pack Configurations (12V – 900V)
            </h2>
          </div>
          <span className="text-xs text-slate-400 font-mono">
            Active Pack: {params.cellCount}S {params.chemistry} ({params.totalCapacityAh}Ah)
          </span>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {categoryTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id)}
              className={`px-3 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer ${
                selectedCategory === tab.id
                  ? 'bg-red-600 border-red-500 text-white'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
              <span className="text-[10px] font-mono opacity-80">({tab.count})</span>
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {filteredPresets.map((preset) => {
            const isCurrent = activePresetId === preset.id;
            const recBrand = getBrandProfile(preset.recommendedBrandId);
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handlePresetSelect(preset)}
                className={`p-3 rounded-xl border text-left transition-all select-none cursor-pointer flex flex-col justify-between ${
                  isCurrent
                    ? 'bg-red-600/20 border-red-500 text-white ring-1 ring-red-500/30'
                    : 'bg-slate-800/80 border-slate-700 text-slate-300 hover:bg-slate-700'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-xs font-bold truncate">{preset.label}</span>
                    <span
                      className={`text-[10px] font-mono px-1.5 py-0.5 rounded shrink-0 ${
                        preset.category === 'ev'
                          ? 'bg-amber-500/20 text-amber-300'
                          : preset.category === 'ess'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : preset.category === 'uav'
                          ? 'bg-purple-500/20 text-purple-300'
                          : 'bg-blue-500/20 text-blue-300'
                      }`}
                    >
                      {preset.voltageLabel}
                    </span>
                  </div>
                  <div className="text-[11px] font-mono text-slate-400 mt-1">
                    {preset.capacityAh}Ah ({preset.energyKwh} kWh) &bull; {preset.chargeOcpA}A / {preset.dischargeOcpA}A
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-between text-[10px] font-mono">
                  <span className="text-slate-300">{preset.cellCount}S {preset.chemistry}</span>
                  <span className={`${recBrand.accentText}`}>Rec: {recBrand.badgeText}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Success Notification Banner */}
      {saveSuccessMsg && (
        <div role="status" className="bg-emerald-950/40 border border-emerald-500/50 rounded-xl p-3 flex items-center gap-2 text-emerald-300 text-xs font-semibold animate-fadeIn">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {importErrorMsg && (
        <div role="alert" className="bg-red-950/40 border border-red-500/50 rounded-xl p-3 flex items-center gap-2 text-red-300 text-xs font-semibold">
          <AlertTriangle className="w-4 h-4 text-red-400 shrink-0" />
          <span>{importErrorMsg}</span>
        </div>
      )}

      {/* Main Parameters Form */}
      <form onSubmit={handleSave} className="space-y-6">
        {/* Custom Chemistry Selector Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h3 className="text-sm font-bold text-white uppercase tracking-wider">
              Custom Cell Chemistry Profile
            </h3>
            <span className="text-xs font-mono text-slate-400">
              Selected: <strong className="text-white">{formData.chemistry}</strong>
            </span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
            {ALL_CHEMISTRIES.map((chem) => {
              const isSelected = formData.chemistry === chem.id;
              return (
                <button
                  key={chem.id}
                  type="button"
                  onClick={() => handleChemistrySelect(chem.id)}
                  className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-red-600/20 border-red-500 text-white'
                      : 'bg-slate-800/70 border-slate-700 text-slate-300 hover:bg-slate-700'
                  }`}
                >
                  <div className="text-xs font-bold">{chem.label}</div>
                  <div className="text-[10px] font-mono text-slate-400 mt-0.5">{chem.voltageRange}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Group 1: Cell Voltages Protection */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800">
              <Zap className="w-4 h-4 text-red-500" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Cell Voltage Protection Thresholds
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Cell Over-Voltage Protection (COVP) [V]
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="2.0"
                  max="4.6"
                  value={formData.cellOverVoltageProtect}
                  onChange={(e) => handleChange('cellOverVoltageProtect', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Active chemistry ({formData.chemistry}) cell cutoff ceiling</span>
                {errors.cellOverVoltageProtect && (
                  <p className="text-red-400 text-[10px] mt-0.5">{errors.cellOverVoltageProtect}</p>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Cell Over-Voltage Release [V]
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="2.0"
                  max="4.5"
                  value={formData.cellOverVoltageRelease}
                  onChange={(e) => handleChange('cellOverVoltageRelease', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Hysteresis recovery voltage after COVP trip</span>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Cell Under-Voltage Protection (CUVP) [V]
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1.4"
                  max="3.6"
                  value={formData.cellUnderVoltageProtect}
                  onChange={(e) => handleChange('cellUnderVoltageProtect', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Active chemistry ({formData.chemistry}) cell low-voltage floor</span>
                {errors.cellUnderVoltageProtect && (
                  <p className="text-red-400 text-[10px] mt-0.5">{errors.cellUnderVoltageProtect}</p>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Cell Under-Voltage Release [V]
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1.5"
                  max="3.7"
                  value={formData.cellUnderVoltageRelease}
                  onChange={(e) => handleChange('cellUnderVoltageRelease', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Recovery threshold to re-close discharge gate</span>
              </div>
            </div>
          </div>

          {/* Group 2: Current & Capacity Limits */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800">
              <BatteryCharging className="w-4 h-4 text-amber-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Current Limits &amp; Capacity Specs
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Nominal Battery Pack Capacity [Ah]
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="3000"
                  value={formData.totalCapacityAh}
                  onChange={(e) => handleChange('totalCapacityAh', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Used for Coulomb counting &amp; SOC% calculation (1 – 3000 Ah)</span>
                {errors.totalCapacityAh && (
                  <p className="text-red-400 text-[10px] mt-0.5">{errors.totalCapacityAh}</p>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Charge Overcurrent Protection (CHG OCP) [A]
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="1500"
                  value={formData.chargeOverCurrentProtect}
                  onChange={(e) => handleChange('chargeOverCurrentProtect', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Max continuous charging / DC fast-charge current (up to 1500 A)</span>
                {errors.chargeOverCurrentProtect && (
                  <p className="text-red-400 text-[10px] mt-0.5">{errors.chargeOverCurrentProtect}</p>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Discharge Overcurrent Protection (DSG OCP) [A]
                </label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="2500"
                  value={formData.dischargeOverCurrentProtect}
                  onChange={(e) => handleChange('dischargeOverCurrentProtect', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Max continuous traction motor / inverter discharge (up to 2500 A)</span>
                {errors.dischargeOverCurrentProtect && (
                  <p className="text-red-400 text-[10px] mt-0.5">{errors.dischargeOverCurrentProtect}</p>
                )}
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Cell String Count (S)
                </label>
                <input
                  type="number"
                  step="1"
                  min="3"
                  max="260"
                  value={formData.cellCount}
                  onChange={(e) => handleChange('cellCount', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">3S to 260S series strings (12V storage, UAVs, ESS &amp; 900V+ EV packs)</span>
                {errors.cellCount && (
                  <p className="text-red-400 text-[10px] mt-0.5">{errors.cellCount}</p>
                )}
              </div>
            </div>
          </div>

          {/* Group 3: Active Balancing Thresholds */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800">
              <Sliders className="w-4 h-4 text-blue-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Balancing Settings ({activeBrand.balancingSpec})
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Balancing Start Voltage [V]
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="1.8"
                  max="4.3"
                  value={formData.balanceStartVoltage}
                  onChange={(e) => handleChange('balanceStartVoltage', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">Engage equalizer once highest cell exceeds this voltage</span>
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">
                  Balancing Precision Trigger (&Delta;V) [V]
                </label>
                <input
                  type="number"
                  step="0.005"
                  min="0.005"
                  max="0.100"
                  value={formData.balanceDeltaThreshold}
                  onChange={(e) => handleChange('balanceDeltaThreshold', e.target.value)}
                  className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                />
                <span className="text-[10px] text-slate-400">
                  Current: {(formData.balanceDeltaThreshold * 1000).toFixed(0)} mV delta activates equalizer
                </span>
              </div>
            </div>
          </div>

          {/* Group 4: Temperature Cutoffs */}
          <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-lg">
            <div className="flex items-center gap-2 mb-4 pb-3 border-b border-slate-800">
              <Zap className="w-4 h-4 text-purple-400" />
              <h3 className="text-sm font-bold text-white uppercase tracking-wider">
                Thermal &amp; Low-Temp Protection
              </h3>
            </div>

            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Charge High Temp [°C]
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={formData.chargeHighTempProtect}
                    onChange={(e) => handleChange('chargeHighTempProtect', e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Discharge High Temp [°C]
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={formData.dischargeHighTempProtect}
                    onChange={(e) => handleChange('dischargeHighTempProtect', e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    Charge Low Freeze [°C]
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={formData.chargeLowTempProtect}
                    onChange={(e) => handleChange('chargeLowTempProtect', e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-slate-300 font-medium mb-1">
                    {activeBrand.switchArchitecture === 'HV Contactor' ? 'Contactor / Shunt Limit [°C]' : 'MOS Heatsink Limit [°C]'}
                  </label>
                  <input
                    type="number"
                    step="1"
                    value={formData.mosHighTempProtect}
                    onChange={(e) => handleChange('mosHighTempProtect', e.target.value)}
                    className="w-full bg-slate-800 border border-slate-700 rounded-lg px-3 py-2 text-white font-mono focus:border-red-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons Bar */}
        <div className="bg-slate-900 border border-slate-800 rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold text-xs flex items-center gap-2 transition-all shadow-lg shadow-red-600/30 cursor-pointer"
            >
              <span>Enter &amp; Write to {activeBrand.shortName}</span>
              <CornerDownLeft className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={resetParamsToDefault}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Factory Defaults</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={exportConfigJson}
              className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export JSON</span>
            </button>

            <label className="px-3.5 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 text-xs font-medium flex items-center gap-1.5 transition-colors cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Import JSON</span>
              <input type="file" accept=".json" onChange={handleFileUpload} className="hidden" />
            </label>
          </div>
        </div>
      </form>
    </div>
  );
};
