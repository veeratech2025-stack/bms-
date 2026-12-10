import React, { useMemo, useState } from 'react';
import { useBMS } from '../context/BMSContext';
import { BMS_BRANDS, ALL_CHEMISTRIES } from '../utils/bms-profiles';
import { PACK_PRESETS, PackCategory } from '../utils/bms-math';
import {
  HomeBatteryMode,
  HomeSetupSelection,
  createInitialHomeSetupSelection,
  validateHomeSetup,
} from '../utils/home-setup';
import {
  USB_BENCH_PROFILES,
  UsbVerificationResult,
  connectAndVerifyPhysicalUsbBms,
  decodeBmsHandshakeFrame,
  isWebSerialSupported,
  parseHexFrameInput,
  runUsbBenchProbe,
  usbResultToResolvedBattery,
} from '../utils/usb-bms';
import { BMSBrandId, BatteryChemistry } from '../types/bms';
import {
  ArrowRight,
  BatteryCharging,
  Check,
  CheckCircle2,
  Cpu,
  Lock,
  RotateCcw,
  ShieldCheck,
  SlidersHorizontal,
  AlertTriangle,
  Usb,
  Cable,
  Terminal,
  RefreshCw,
} from 'lucide-react';

type PackCategoryFilter = PackCategory | 'all';
type SetupMethod = 'manual' | 'usb';

const CATEGORY_TABS: Array<{ id: PackCategoryFilter; label: string }> = [
  { id: 'ev', label: 'EV Car 300V–900V' },
  { id: 'ess', label: 'Solar ESS / BESS' },
  { id: 'light_ev', label: 'Light EV & Marine' },
  { id: 'uav', label: 'UAV / LiPo' },
  { id: 'all', label: 'All Packs' },
];

const USB_BAUD_RATES = [9600, 19200, 57600, 115200, 250000, 500000];

export const HomePage: React.FC = () => {
  const { completeHomeSetup } = useBMS();
  const [setupMethod, setSetupMethod] = useState<SetupMethod>('manual');
  const [selection, setSelection] = useState<HomeSetupSelection>(() =>
    createInitialHomeSetupSelection()
  );
  const [categoryFilter, setCategoryFilter] = useState<PackCategoryFilter>('ev');
  const [attemptedProceed, setAttemptedProceed] = useState<boolean>(false);

  // USB Verification State
  const [usbBaudRate, setUsbBaudRate] = useState<number>(115200);
  const [usbScanning, setUsbScanning] = useState<boolean>(false);
  const [usbStatusMessage, setUsbStatusMessage] = useState<string | null>(null);
  const [usbStatusError, setUsbStatusError] = useState<boolean>(false);
  const [usbVerification, setUsbVerification] = useState<UsbVerificationResult | null>(null);
  const [selectedBenchProfileId, setSelectedBenchProfileId] = useState<string>(USB_BENCH_PROFILES[0].id);
  const [showHexDecoder, setShowHexDecoder] = useState<boolean>(false);
  const [rawHexInput, setRawHexInput] = useState<string>('');

  const manualValidation = useMemo(() => validateHomeSetup(selection), [selection]);
  const webSerialAvailable = useMemo(() => isWebSerialSupported(), []);

  const visiblePresets = useMemo(() => {
    if (categoryFilter === 'all') return PACK_PRESETS;
    return PACK_PRESETS.filter((p) => p.category === categoryFilter);
  }, [categoryFilter]);

  const usbResolvedBattery = useMemo(
    () => (usbVerification ? usbResultToResolvedBattery(usbVerification) : null),
    [usbVerification]
  );

  const canProceed =
    setupMethod === 'manual' ? manualValidation.canProceed : usbVerification !== null;

  const headerProgressLabel =
    setupMethod === 'manual'
      ? `${(manualValidation.hasBrand ? 1 : 0) + (manualValidation.hasValidBattery ? 1 : 0)} / 2 Configured`
      : usbVerification
      ? 'USB Verified (3 / 3)'
      : 'USB Awaiting Verification';

  const handleSelectBrand = (brandId: BMSBrandId) => {
    setSelection((prev) => ({
      ...prev,
      brandId,
    }));
  };

  const handleModeChange = (batteryMode: HomeBatteryMode) => {
    setSelection((prev) => ({
      ...prev,
      batteryMode,
    }));
  };

  const handleSelectPreset = (presetId: string) => {
    setSelection((prev) => ({
      ...prev,
      batteryMode: 'preset',
      presetId,
    }));
  };

  const handleCustomChemistry = (chemistry: BatteryChemistry) => {
    setSelection((prev) => ({
      ...prev,
      batteryMode: 'custom',
      customConfig: {
        ...prev.customConfig,
        chemistry,
      },
    }));
  };

  const handleCustomField = (
    field: 'cellCount' | 'capacityAh' | 'chargeOcpA' | 'dischargeOcpA',
    value: string
  ) => {
    setSelection((prev) => ({
      ...prev,
      batteryMode: 'custom',
      customConfig: {
        ...prev.customConfig,
        [field]: value,
      },
    }));
  };

  const handleConnectPhysicalUsb = async () => {
    setUsbScanning(true);
    setUsbStatusError(false);
    setUsbStatusMessage('Opening USB serial port selector and probing BMS handshake...');
    const response = await connectAndVerifyPhysicalUsbBms(usbBaudRate);
    setUsbScanning(false);

    if (response.ok && response.result) {
      setUsbVerification(response.result);
      setUsbStatusError(false);
      setUsbStatusMessage(response.message);
    } else {
      setUsbStatusError(true);
      setUsbStatusMessage(response.message);
      if (response.rawFrameHex) {
        setRawHexInput(response.rawFrameHex);
      }
    }
  };

  const handleRunBenchProbe = (profileId: string) => {
    setSelectedBenchProfileId(profileId);
    setUsbScanning(true);
    setUsbStatusError(false);
    setUsbStatusMessage('Probing USB adapter handshake and decoding BMS identification frame...');

    const response = runUsbBenchProbe(profileId);
    setUsbScanning(false);

    if (response.ok && response.result) {
      setUsbVerification(response.result);
      setUsbStatusError(false);
      setUsbStatusMessage(response.message);
    } else {
      setUsbStatusError(true);
      setUsbStatusMessage(response.message);
    }
  };

  const handleDecodeHexFrame = () => {
    const parsed = parseHexFrameInput(rawHexInput);
    if (!parsed) {
      setUsbStatusError(true);
      setUsbStatusMessage('Enter a valid hexadecimal BMS response frame (minimum 13 bytes, e.g. A5 01 01 ...).');
      return;
    }

    const decoded = decodeBmsHandshakeFrame(
      parsed,
      {
        portLabel: 'Manual USB Hex Capture',
        chipset: 'USB Serial Frame Decoder',
        baudRate: usbBaudRate,
        transport: 'USB-UART',
      },
      'hex-frame'
    );

    if (decoded.ok) {
      setUsbVerification(decoded.result);
      setUsbStatusError(false);
      setUsbStatusMessage(
        `Decoded raw USB hex frame: ${decoded.result.brandProfile.shortName} · ${decoded.result.cellCount}S ${decoded.result.chemistry}.`
      );
    } else {
      setUsbStatusError(true);
      setUsbStatusMessage(decoded.message);
    }
  };

  const handleReset = () => {
    if (setupMethod === 'manual') {
      setSelection(createInitialHomeSetupSelection());
      setAttemptedProceed(false);
    } else {
      setUsbVerification(null);
      setUsbStatusMessage(null);
      setUsbStatusError(false);
      setRawHexInput('');
    }
  };

  const handleProceed = (e: React.FormEvent) => {
    e.preventDefault();
    setAttemptedProceed(true);

    if (setupMethod === 'usb') {
      if (!usbVerification || !usbResolvedBattery) return;
      completeHomeSetup(usbVerification.brandId, usbResolvedBattery, usbVerification);
      return;
    }

    if (!manualValidation.canProceed || !manualValidation.resolvedBrand || !manualValidation.resolvedBattery) {
      return;
    }
    completeHomeSetup(manualValidation.resolvedBrand.id, manualValidation.resolvedBattery, null);
  };

  const hasAnySelection =
    setupMethod === 'manual'
      ? Boolean(
          selection.brandId ||
            selection.presetId ||
            selection.customConfig.chemistry ||
            selection.customConfig.cellCount
        )
      : Boolean(usbVerification || usbStatusMessage);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-600 selection:text-white">
      {/* Top Bar */}
      <header className="sticky top-0 z-30 bg-slate-900/95 backdrop-blur border-b border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-cyan-600 flex items-center justify-center text-white font-black text-xs tracking-tight border border-cyan-400/30 shrink-0 select-none">
              VT
            </div>
            <div className="flex items-center gap-2 min-w-0">
              <span className="font-extrabold text-sm sm:text-base tracking-wide text-white whitespace-nowrap">
                VEERATECH
              </span>
              <span className="text-slate-600 hidden sm:inline">·</span>
              <span className="text-xs font-mono text-slate-400 truncate hidden sm:inline">
                Universal BMS Configuration Console
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs font-mono shrink-0">
            <span
              className={
                canProceed
                  ? 'text-emerald-400 font-semibold whitespace-nowrap'
                  : 'text-slate-400 whitespace-nowrap'
              }
            >
              {headerProgressLabel}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8">
        {/* Hero Header */}
        <section className="mb-6 border-b border-slate-800/80 pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="max-w-2xl">
              <p className="text-xs font-mono uppercase tracking-widest text-cyan-400 mb-1.5">
                Veeratech Home · Pre-Flight Setup
              </p>
              <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Select BMS &amp; Battery Pack Configuration
              </h1>
              <p className="text-sm text-slate-400 mt-2 leading-relaxed">
                Choose your BMS controller and battery pack manually, or connect your BMS directly by USB to automatically verify the BMS type, battery chemistry, and series cell count before proceeding.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-400 flex flex-wrap items-center gap-x-3 gap-y-1 shrink-0">
              <span className="whitespace-nowrap">8 BMS Platforms</span>
              <span className="text-slate-700" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">6 Chemistries</span>
              <span className="text-slate-700" aria-hidden="true">·</span>
              <span className="whitespace-nowrap">12V–900V Packs</span>
            </div>
          </div>

          {/* Primary Setup Method Switcher: Manual vs USB Auto-Verify */}
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="setup-method-manual"
              aria-pressed={setupMethod === 'manual'}
              onClick={() => setSetupMethod('manual')}
              className={`p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                setupMethod === 'manual'
                  ? 'bg-cyan-500/10 border-cyan-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                    setupMethod === 'manual'
                      ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <SlidersHorizontal className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white">Manual BMS &amp; Battery Selection</div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    Pick BMS platform and preset or custom pack specs manually
                  </div>
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                  setupMethod === 'manual'
                    ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                    : 'border-slate-700 bg-slate-950'
                }`}
              >
                {setupMethod === 'manual' && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </button>

            <button
              type="button"
              data-testid="setup-method-usb"
              aria-pressed={setupMethod === 'usb'}
              onClick={() => setSetupMethod('usb')}
              className={`p-3.5 rounded-xl border text-left transition-colors flex items-center justify-between gap-3 ${
                setupMethod === 'usb'
                  ? 'bg-cyan-500/10 border-cyan-500 text-white'
                  : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700 hover:bg-slate-800/50'
              }`}
            >
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className={`w-9 h-9 rounded-lg flex items-center justify-center border shrink-0 ${
                    setupMethod === 'usb'
                      ? 'bg-cyan-600/20 border-cyan-500/40 text-cyan-300'
                      : 'bg-slate-950 border-slate-800 text-slate-400'
                  }`}
                >
                  <Usb className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="font-bold text-sm text-white">Connect BMS by USB (Auto-Verify)</div>
                  <div className="text-xs text-slate-400 mt-0.5 truncate">
                    Verify BMS type, battery chemistry &amp; series count via USB
                  </div>
                </div>
              </div>
              <div
                className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                  setupMethod === 'usb'
                    ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                    : 'border-slate-700 bg-slate-950'
                }`}
              >
                {setupMethod === 'usb' && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
            </button>
          </div>
        </section>

        <form onSubmit={handleProceed} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left Configuration Column */}
          <div className="lg:col-span-8 space-y-6">
            {setupMethod === 'manual' ? (
              <>
                {/* STEP 1: BMS CONTROLLER CONFIGURATION */}
                <section
                  aria-labelledby="step-bms-heading"
                  className="bg-slate-900 border border-slate-800 rounded-xl p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-4 border-b border-slate-800 mb-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-mono font-bold border shrink-0 ${
                          manualValidation.hasBrand
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                        }`}
                      >
                        {manualValidation.hasBrand ? <Check className="w-4 h-4" /> : '1'}
                      </div>
                      <div>
                        <h2 id="step-bms-heading" className="text-base font-bold text-white flex items-center gap-2">
                          <Cpu className="w-4 h-4 text-cyan-400 shrink-0" />
                          <span>BMS Controller Configuration</span>
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Choose the controller hardware platform to emulate and calibrate.
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                      {manualValidation.resolvedBrand
                        ? `Selected: ${manualValidation.resolvedBrand.shortName}`
                        : 'Required · Select 1 of 8'}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {BMS_BRANDS.map((brand) => {
                      const isSelected = selection.brandId === brand.id;
                      return (
                        <button
                          key={brand.id}
                          type="button"
                          data-testid={`bms-brand-${brand.id}`}
                          aria-pressed={isSelected}
                          onClick={() => handleSelectBrand(brand.id)}
                          className={`text-left p-3.5 rounded-lg border transition-colors ${
                            isSelected
                              ? 'bg-cyan-500/10 border-cyan-500 text-white'
                              : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40 text-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-sm text-white truncate">
                                  {brand.shortName}
                                </span>
                                <span className="text-[11px] font-mono text-slate-400 whitespace-nowrap">
                                  {brand.minCells}S–{brand.maxCells}S
                                </span>
                              </div>
                              <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                                {brand.tagline}
                              </p>
                            </div>
                            <div
                              className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 mt-0.5 ${
                                isSelected
                                  ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                                  : 'border-slate-700 bg-slate-900'
                              }`}
                            >
                              {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                            </div>
                          </div>

                          <div className="mt-2.5 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span className="whitespace-nowrap">{brand.topology}</span>
                            <span className="text-slate-600" aria-hidden="true">&middot;</span>
                            <span className="whitespace-nowrap">{brand.defaultProtocol}</span>
                            <span className="text-slate-600" aria-hidden="true">&middot;</span>
                            <span className="whitespace-nowrap text-slate-300">{brand.maxCurrentA}A</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* STEP 2: BATTERY PACK CONFIGURATION */}
                <section
                  aria-labelledby="step-battery-heading"
                  className="bg-slate-900 border border-slate-800 rounded-xl p-5"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800 mb-4">
                    <div className="flex items-center gap-2.5">
                      <div
                        className={`w-7 h-7 rounded-md flex items-center justify-center text-xs font-mono font-bold border shrink-0 ${
                          manualValidation.hasValidBattery
                            ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-400'
                            : 'bg-cyan-500/15 border-cyan-500/40 text-cyan-300'
                        }`}
                      >
                        {manualValidation.hasValidBattery ? <Check className="w-4 h-4" /> : '2'}
                      </div>
                      <div>
                        <h2 id="step-battery-heading" className="text-base font-bold text-white flex items-center gap-2">
                          <BatteryCharging className="w-4 h-4 text-cyan-400 shrink-0" />
                          <span>Battery Pack Configuration</span>
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Select a standard pack profile (12V–900V EV/ESS) or manually specify custom pack parameters.
                        </p>
                      </div>
                    </div>

                    {/* Mode Switch */}
                    <div className="inline-flex rounded-lg bg-slate-950 border border-slate-800 p-1 self-start sm:self-auto shrink-0">
                      <button
                        type="button"
                        data-testid="battery-mode-preset"
                        onClick={() => handleModeChange('preset')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          selection.batteryMode === 'preset'
                            ? 'bg-cyan-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        Preset Packs ({PACK_PRESETS.length})
                      </button>
                      <button
                        type="button"
                        data-testid="battery-mode-custom"
                        onClick={() => handleModeChange('custom')}
                        className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors whitespace-nowrap flex items-center gap-1.5 ${
                          selection.batteryMode === 'custom'
                            ? 'bg-cyan-600 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <SlidersHorizontal className="w-3.5 h-3.5 shrink-0" />
                        <span>Manual Custom Pack</span>
                      </button>
                    </div>
                  </div>

                  {selection.batteryMode === 'preset' ? (
                    <div className="space-y-4">
                      {/* Category Tabs */}
                      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
                        {CATEGORY_TABS.map((tab) => {
                          const active = categoryFilter === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              onClick={() => setCategoryFilter(tab.id)}
                              className={`px-3 py-1.5 rounded-md text-xs font-medium whitespace-nowrap shrink-0 border transition-colors ${
                                active
                                  ? 'bg-slate-800 border-cyan-500/50 text-cyan-300'
                                  : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                      </div>

                      {/* Preset Pack Grid */}
                      <div
                        className={`grid grid-cols-1 sm:grid-cols-2 gap-3 ${
                          categoryFilter === 'all' ? 'max-h-[480px] overflow-y-auto pr-1' : ''
                        }`}
                      >
                        {visiblePresets.map((preset) => {
                          const isSelected = selection.presetId === preset.id;
                          return (
                            <button
                              key={preset.id}
                              type="button"
                              data-testid={`pack-preset-${preset.id}`}
                              aria-pressed={isSelected}
                              onClick={() => handleSelectPreset(preset.id)}
                              className={`text-left p-3.5 rounded-lg border transition-colors ${
                                isSelected
                                  ? 'bg-cyan-500/10 border-cyan-500 text-white'
                                  : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40 text-slate-200'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="min-w-0">
                                  <div className="flex items-baseline gap-2">
                                    <span className="font-mono tabular-nums font-bold text-base text-cyan-300">
                                      {preset.voltageLabel}
                                    </span>
                                    <span className="font-semibold text-xs text-white truncate">
                                      {preset.label}
                                    </span>
                                  </div>
                                  <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                                    {preset.description}
                                  </p>
                                </div>
                                <div
                                  className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 mt-0.5 ${
                                    isSelected
                                      ? 'bg-cyan-500 border-cyan-400 text-slate-950'
                                      : 'border-slate-700 bg-slate-900'
                                  }`}
                                >
                                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                                </div>
                              </div>

                              <div className="mt-2.5 pt-2 border-t border-slate-800/80 text-[11px] font-mono tabular-nums text-slate-400">
                                {preset.cellCount}S {preset.chemistry} &middot; {preset.capacityAh}Ah &middot; {preset.energyKwh} kWh &middot; {preset.dischargeOcpA}A Max
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : (
                    /* Manual Custom Battery Builder */
                    <div className="space-y-5">
                      <div>
                        <label className="block text-xs font-mono uppercase tracking-wider text-slate-400 mb-2">
                          Cell Chemistry <span className="text-cyan-400">*</span>
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                          {ALL_CHEMISTRIES.map((chem) => {
                            const active = selection.customConfig.chemistry === chem.id;
                            return (
                              <button
                                key={chem.id}
                                type="button"
                                data-testid={`custom-chem-${chem.id}`}
                                aria-pressed={active}
                                onClick={() => handleCustomChemistry(chem.id)}
                                className={`p-3 rounded-lg border text-left transition-colors ${
                                  active
                                    ? 'bg-cyan-500/10 border-cyan-500 text-white'
                                    : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 text-slate-300'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-1">
                                  <span className="font-semibold text-xs text-white">{chem.label}</span>
                                  {active && <Check className="w-3.5 h-3.5 text-cyan-400 shrink-0" />}
                                </div>
                                <div className="text-[11px] font-mono text-slate-400 mt-1">
                                  {chem.nominalCellV.toFixed(2)}V nom &middot; {chem.voltageRange}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                        {attemptedProceed && manualValidation.fieldErrors.chemistry && (
                          <p className="text-xs text-red-400 mt-1.5">{manualValidation.fieldErrors.chemistry}</p>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="custom-cell-count" className="block text-xs font-mono text-slate-300 mb-1.5">
                            Series String Count (3S–260S) <span className="text-cyan-400">*</span>
                          </label>
                          <input
                            id="custom-cell-count"
                            type="number"
                            min={3}
                            max={260}
                            step={1}
                            placeholder="e.g. 16, 108, 216"
                            value={selection.customConfig.cellCount}
                            onChange={(e) => handleCustomField('cellCount', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-500 focus:outline-none text-sm font-mono tabular-nums text-white placeholder:text-slate-600"
                          />
                          {selection.customConfig.cellCount && manualValidation.fieldErrors.cellCount && (
                            <p className="text-xs text-red-400 mt-1">{manualValidation.fieldErrors.cellCount}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="custom-capacity-ah" className="block text-xs font-mono text-slate-300 mb-1.5">
                            Nominal Pack Capacity (1–3000 Ah) <span className="text-cyan-400">*</span>
                          </label>
                          <input
                            id="custom-capacity-ah"
                            type="number"
                            min={1}
                            max={3000}
                            step="any"
                            placeholder="e.g. 100, 200, 280"
                            value={selection.customConfig.capacityAh}
                            onChange={(e) => handleCustomField('capacityAh', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-500 focus:outline-none text-sm font-mono tabular-nums text-white placeholder:text-slate-600"
                          />
                          {selection.customConfig.capacityAh && manualValidation.fieldErrors.capacityAh && (
                            <p className="text-xs text-red-400 mt-1">{manualValidation.fieldErrors.capacityAh}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="custom-charge-ocp" className="block text-xs font-mono text-slate-300 mb-1.5">
                            Charge OCP Limit (1–1500 A) <span className="text-cyan-400">*</span>
                          </label>
                          <input
                            id="custom-charge-ocp"
                            type="number"
                            min={1}
                            max={1500}
                            step="any"
                            placeholder="e.g. 60, 250, 500"
                            value={selection.customConfig.chargeOcpA}
                            onChange={(e) => handleCustomField('chargeOcpA', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-500 focus:outline-none text-sm font-mono tabular-nums text-white placeholder:text-slate-600"
                          />
                          {selection.customConfig.chargeOcpA && manualValidation.fieldErrors.chargeOcpA && (
                            <p className="text-xs text-red-400 mt-1">{manualValidation.fieldErrors.chargeOcpA}</p>
                          )}
                        </div>

                        <div>
                          <label htmlFor="custom-discharge-ocp" className="block text-xs font-mono text-slate-300 mb-1.5">
                            Discharge OCP Limit (1–2500 A) <span className="text-cyan-400">*</span>
                          </label>
                          <input
                            id="custom-discharge-ocp"
                            type="number"
                            min={1}
                            max={2500}
                            step="any"
                            placeholder="e.g. 120, 600, 1000"
                            value={selection.customConfig.dischargeOcpA}
                            onChange={(e) => handleCustomField('dischargeOcpA', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-500 focus:outline-none text-sm font-mono tabular-nums text-white placeholder:text-slate-600"
                          />
                          {selection.customConfig.dischargeOcpA && manualValidation.fieldErrors.dischargeOcpA && (
                            <p className="text-xs text-red-400 mt-1">{manualValidation.fieldErrors.dischargeOcpA}</p>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </section>
              </>
            ) : (
              /* OPTION 2: CONNECT BMS BY USB (AUTO-VERIFY) */
              <div className="space-y-6">
                {/* Direct Hardware USB Serial Connection */}
                <section
                  aria-labelledby="usb-connect-heading"
                  className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-800">
                    <div className="flex items-center gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-cyan-500/15 border border-cyan-500/40 text-cyan-300 flex items-center justify-center shrink-0">
                        <Usb className="w-4 h-4" />
                      </div>
                      <div>
                        <h2 id="usb-connect-heading" className="text-base font-bold text-white">
                          Direct USB BMS Hardware Probe
                        </h2>
                        <p className="text-xs text-slate-400 mt-0.5">
                          Connect a USB-UART, USB-RS485, or USB-CAN cable to automatically read BMS type, battery chemistry, and series count.
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-mono text-slate-400 whitespace-nowrap">
                      {webSerialAvailable ? 'Web Serial Ready' : 'Serial API Unavailable'}
                    </span>
                  </div>

                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="sm:w-44">
                      <label htmlFor="usb-baud-select" className="block text-xs font-mono text-slate-400 mb-1.5">
                        Baud Rate
                      </label>
                      <select
                        id="usb-baud-select"
                        value={usbBaudRate}
                        onChange={(e) => setUsbBaudRate(Number(e.target.value))}
                        className="w-full px-3 py-2.5 rounded-lg bg-slate-950 border border-slate-700 focus:border-cyan-500 focus:outline-none text-xs font-mono text-white"
                      >
                        {USB_BAUD_RATES.map((rate) => (
                          <option key={rate} value={rate}>
                            {rate} baud
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="button"
                      data-testid="connect-physical-usb-btn"
                      disabled={usbScanning}
                      onClick={handleConnectPhysicalUsb}
                      className="flex-1 py-2.5 px-4 rounded-lg bg-cyan-600 hover:bg-cyan-500 disabled:bg-slate-800 disabled:text-slate-500 text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                    >
                      {usbScanning ? (
                        <>
                          <RefreshCw className="w-4 h-4 animate-spin shrink-0" />
                          <span>Probing USB Port...</span>
                        </>
                      ) : (
                        <>
                          <Cable className="w-4 h-4 shrink-0" />
                          <span>Connect Physical USB BMS Port</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="text-[11px] font-mono text-slate-500 flex flex-wrap items-center gap-x-2 gap-y-1">
                    <span>Supported Bridges: CH340 USB-UART</span>
                    <span aria-hidden="true">·</span>
                    <span>FT232RL USB-RS485</span>
                    <span aria-hidden="true">·</span>
                    <span>CP2102 USB-TTL</span>
                    <span aria-hidden="true">·</span>
                    <span>PEAK / SLCAN USB-CAN</span>
                  </div>

                  {usbStatusMessage && (
                    <div
                      data-testid="usb-status-banner"
                      className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
                        usbStatusError
                          ? 'bg-amber-500/10 border-amber-500/35 text-amber-200'
                          : 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                      }`}
                    >
                      {usbStatusError ? (
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      ) : (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      <span>{usbStatusMessage}</span>
                    </div>
                  )}
                </section>

                {/* USB Verification Report (Shown immediately once verified) */}
                {usbVerification && (
                  <section
                    data-testid="usb-verification-report"
                    aria-label="USB Verification Report"
                    className="bg-slate-900 border border-emerald-500/40 rounded-xl p-5 space-y-4"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                      <div className="flex items-center gap-2 text-emerald-400 font-bold text-sm">
                        <ShieldCheck className="w-4 h-4 shrink-0" />
                        <span>USB Hardware Verification Complete</span>
                      </div>
                      <span className="text-xs font-mono text-slate-400">
                        Checksum OK &middot; {usbVerification.usbMeta.transport} &middot; {usbVerification.usbMeta.baudRate} baud
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                          Verified BMS Type
                        </div>
                        <div className="font-bold text-sm text-white mt-1">
                          {usbVerification.brandProfile.fullName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-400 mt-1">
                          {usbVerification.brandProfile.topology} &middot; {usbVerification.firmwareVersion}
                        </div>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                          Verified Battery Type
                        </div>
                        <div className="font-bold text-sm text-white mt-1">
                          {usbVerification.chemistry}
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                          {usbVerification.measuredVoltageV}V measured &middot; {usbVerification.energyKwh} kWh
                        </div>
                      </div>

                      <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800">
                        <div className="text-[10px] font-mono uppercase tracking-wider text-emerald-400">
                          Verified Battery Series
                        </div>
                        <div className="font-bold text-sm text-cyan-300 font-mono tabular-nums mt-1">
                          {usbVerification.cellCount}S ({usbVerification.cellCount} Cells in Series)
                        </div>
                        <div className="text-[11px] font-mono tabular-nums text-slate-400 mt-1">
                          {usbVerification.capacityAh}Ah &middot; {usbVerification.dischargeOcpA}A Max
                        </div>
                      </div>
                    </div>

                    <div className="text-[11px] font-mono text-slate-400 bg-slate-950/70 border border-slate-800 rounded-lg px-3 py-2 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5">
                      <span className="truncate">
                        Port: {usbVerification.usbMeta.portLabel} ({usbVerification.usbMeta.chipset})
                      </span>
                      <span className="text-slate-500 truncate">
                        RX: {usbVerification.rawFrameHex}
                      </span>
                    </div>
                  </section>
                )}

                {/* USB Adapter Bench Probe & Raw Hex Frame Decoder */}
                <section className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-slate-800">
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        USB Cable Bench Probe (Verify Protocol Frame)
                      </h3>
                      <p className="text-xs text-slate-400 mt-0.5">
                        Test USB-UART, USB-RS485, or USB-CAN handshake verification across all 8 BMS platforms without a physical cable plugged in.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowHexDecoder((v) => !v)}
                      className="text-xs font-mono text-cyan-400 hover:text-cyan-300 flex items-center gap-1.5 self-start sm:self-auto whitespace-nowrap"
                    >
                      <Terminal className="w-3.5 h-3.5 shrink-0" />
                      <span>{showHexDecoder ? 'Hide Hex Decoder' : 'Decode Raw Hex Frame'}</span>
                    </button>
                  </div>

                  {showHexDecoder && (
                    <div className="p-3.5 rounded-lg bg-slate-950 border border-slate-800 space-y-2.5">
                      <label htmlFor="raw-usb-hex" className="block text-xs font-mono text-slate-300">
                        Paste Raw USB Response Frame (Hex Bytes)
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          id="raw-usb-hex"
                          type="text"
                          value={rawHexInput}
                          onChange={(e) => setRawHexInput(e.target.value)}
                          placeholder="e.g. A5 01 01 00 10 00 64 02 15 00 78 0C 6A"
                          className="flex-1 px-3 py-2 rounded-lg bg-slate-900 border border-slate-700 focus:border-cyan-500 focus:outline-none text-xs font-mono text-white placeholder:text-slate-600"
                        />
                        <button
                          type="button"
                          data-testid="decode-hex-btn"
                          onClick={handleDecodeHexFrame}
                          className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-cyan-300 whitespace-nowrap"
                        >
                          Decode &amp; Verify
                        </button>
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {USB_BENCH_PROFILES.map((profile) => {
                      const isVerifiedThis =
                        usbVerification?.source === 'bench-probe' &&
                        selectedBenchProfileId === profile.id;
                      return (
                        <button
                          key={profile.id}
                          type="button"
                          data-testid={`usb-bench-${profile.id}`}
                          onClick={() => handleRunBenchProbe(profile.id)}
                          className={`text-left p-3.5 rounded-lg border transition-colors ${
                            isVerifiedThis
                              ? 'bg-emerald-500/10 border-emerald-500 text-white'
                              : 'bg-slate-950/60 border-slate-800 hover:border-slate-700 hover:bg-slate-800/40 text-slate-200'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-bold text-xs text-white truncate">
                                {profile.portLabel}
                              </div>
                              <p className="text-xs text-slate-400 mt-0.5 line-clamp-1">
                                {profile.summary}
                              </p>
                            </div>
                            <span
                              className={`text-[11px] font-mono shrink-0 ${
                                isVerifiedThis ? 'text-emerald-400 font-semibold' : 'text-cyan-400'
                              }`}
                            >
                              {isVerifiedThis ? 'Verified' : 'Probe'}
                            </span>
                          </div>
                          <div className="mt-2 pt-2 border-t border-slate-800/80 text-[11px] font-mono text-slate-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                            <span className="whitespace-nowrap">{profile.transport}</span>
                            <span className="text-slate-600" aria-hidden="true">&middot;</span>
                            <span className="whitespace-nowrap">{profile.baudRate} baud</span>
                            <span className="text-slate-600" aria-hidden="true">&middot;</span>
                            <span className="whitespace-nowrap text-slate-300">
                              {profile.cellCount}S {profile.chemistry}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>
              </div>
            )}
          </div>

          {/* Right Sticky Launch Gate Console */}
          <aside className="lg:col-span-4 lg:sticky lg:top-20 space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-bold uppercase tracking-wider text-white">
                    Session Launch Gate
                  </h2>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {setupMethod === 'usb' ? 'USB hardware verification' : 'Manual confirmation required'}
                  </p>
                </div>
                {hasAnySelection && (
                  <button
                    type="button"
                    onClick={handleReset}
                    className="text-xs font-mono text-slate-400 hover:text-white flex items-center gap-1 transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reset</span>
                  </button>
                )}
              </div>

              {setupMethod === 'manual' ? (
                <>
                  {/* Manual Summary Rows */}
                  <div className="space-y-3">
                    <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        <span>1. BMS Controller</span>
                        <span className={manualValidation.hasBrand ? 'text-emerald-400' : 'text-amber-400'}>
                          {manualValidation.hasBrand ? 'Selected' : 'Pending'}
                        </span>
                      </div>
                      {manualValidation.resolvedBrand ? (
                        <div className="mt-1.5">
                          <div className="font-bold text-sm text-white">
                            {manualValidation.resolvedBrand.fullName}
                          </div>
                          <div className="text-xs font-mono text-slate-400 mt-0.5">
                            {manualValidation.resolvedBrand.topology} &middot; {manualValidation.resolvedBrand.defaultProtocol}
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 mt-1">
                          Select a BMS controller in Step 1.
                        </p>
                      )}
                    </div>

                    <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                      <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                        <span>2. Battery Pack</span>
                        <span className={manualValidation.hasValidBattery ? 'text-emerald-400' : 'text-amber-400'}>
                          {manualValidation.hasValidBattery ? 'Selected' : 'Pending'}
                        </span>
                      </div>
                      {manualValidation.resolvedBattery ? (
                        <div className="mt-1.5">
                          <div className="font-bold text-sm text-white">
                            {manualValidation.resolvedBattery.label}
                          </div>
                          <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-800/80 font-mono tabular-nums text-xs">
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">Nominal</div>
                              <div className="text-cyan-300 font-semibold">
                                {manualValidation.resolvedBattery.nominalVoltageV}V
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">Energy</div>
                              <div className="text-white font-semibold">
                                {manualValidation.resolvedBattery.energyKwh} kWh
                              </div>
                            </div>
                            <div>
                              <div className="text-[10px] text-slate-500 uppercase">Max DSG</div>
                              <div className="text-white font-semibold">
                                {manualValidation.resolvedBattery.dischargeOcpA}A
                              </div>
                            </div>
                          </div>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 mt-1">
                          {selection.batteryMode === 'preset'
                            ? 'Choose a battery pack preset in Step 2.'
                            : 'Complete all required custom battery parameters in Step 2.'}
                        </p>
                      )}
                    </div>
                  </div>

                  {manualValidation.compatibilityNote && (
                    <div className="p-3 rounded-lg bg-amber-500/10 border border-amber-500/30 text-xs text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                      <span>{manualValidation.compatibilityNote}</span>
                    </div>
                  )}

                  {!manualValidation.canProceed && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>Complete Both Selections to Continue</span>
                      </div>
                      <ul className="space-y-1 text-slate-400 pl-5 list-disc">
                        {manualValidation.missingSteps.map((step) => (
                          <li key={step}>{step}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </>
              ) : (
                /* USB Summary Rows */
                <div className="space-y-3">
                  <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      <span>1. BMS Type</span>
                      <span className={usbVerification ? 'text-emerald-400' : 'text-amber-400'}>
                        {usbVerification ? 'USB Verified' : 'Awaiting USB'}
                      </span>
                    </div>
                    {usbVerification ? (
                      <div className="mt-1.5">
                        <div className="font-bold text-sm text-white">
                          {usbVerification.brandProfile.fullName}
                        </div>
                        <div className="text-xs font-mono text-slate-400 mt-0.5">
                          {usbVerification.usbMeta.transport} &middot; {usbVerification.usbMeta.chipset}
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1">
                        Connect USB port or run bench probe to identify BMS.
                      </p>
                    )}
                  </div>

                  <div className="p-3 rounded-lg bg-slate-950/70 border border-slate-800">
                    <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-slate-400">
                      <span>2. Battery Type &amp; Series</span>
                      <span className={usbVerification ? 'text-emerald-400' : 'text-amber-400'}>
                        {usbVerification ? 'USB Verified' : 'Awaiting USB'}
                      </span>
                    </div>
                    {usbVerification ? (
                      <div className="mt-1.5">
                        <div className="font-bold text-sm text-white">
                          {usbVerification.cellCount}S {usbVerification.chemistry} ({usbVerification.capacityAh}Ah)
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-2 pt-2 border-t border-slate-800/80 font-mono tabular-nums text-xs">
                          <div>
                            <div className="text-[10px] text-slate-500 uppercase">Nominal</div>
                            <div className="text-cyan-300 font-semibold">
                              {usbVerification.nominalVoltageV}V
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500 uppercase">Series</div>
                            <div className="text-white font-semibold">
                              {usbVerification.cellCount}S
                            </div>
                          </div>
                          <div>
                            <div className="text-[10px] text-slate-500 uppercase">Max DSG</div>
                            <div className="text-white font-semibold">
                              {usbVerification.dischargeOcpA}A
                            </div>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <p className="text-xs text-slate-500 mt-1">
                        Chemistry and series string count will populate automatically from USB handshake.
                      </p>
                    )}
                  </div>

                  {!usbVerification && (
                    <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-300 space-y-1.5">
                      <div className="flex items-center gap-1.5 font-semibold text-slate-200">
                        <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>USB Verification Required</span>
                      </div>
                      <ul className="space-y-1 text-slate-400 pl-5 list-disc">
                        <li>Connect BMS via USB or run a USB cable probe</li>
                        <li>Confirm verified BMS type, battery chemistry &amp; series</li>
                      </ul>
                    </div>
                  )}
                </div>
              )}

              {/* Primary Proceed Button */}
              <button
                type="submit"
                data-testid="proceed-to-dashboard"
                disabled={!canProceed}
                className={`w-full py-3 px-4 rounded-lg font-semibold text-sm flex items-center justify-center gap-2 transition-colors whitespace-nowrap ${
                  canProceed
                    ? 'bg-cyan-600 hover:bg-cyan-500 text-white cursor-pointer'
                    : 'bg-slate-800 text-slate-500 border border-slate-700 cursor-not-allowed'
                }`}
              >
                {canProceed ? (
                  <>
                    <span>Proceed to BMS Dashboard</span>
                    <ArrowRight className="w-4 h-4 shrink-0" />
                  </>
                ) : (
                  <>
                    <Lock className="w-4 h-4 shrink-0" />
                    <span>
                      {setupMethod === 'usb'
                        ? 'Verify USB BMS to Proceed'
                        : 'Select BMS & Battery to Proceed'}
                    </span>
                  </>
                )}
              </button>

              {canProceed && (
                <div className="flex items-center justify-center gap-1.5 text-xs text-emerald-400 font-mono">
                  <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  <span>
                    {setupMethod === 'usb'
                      ? 'USB hardware verified — ready to launch'
                      : 'Ready to initialize Veeratech workspace'}
                  </span>
                </div>
              )}
            </div>
          </aside>
        </form>
      </main>

      {/* Footer */}
      <footer className="bg-slate-900 border-t border-slate-800 py-3 text-xs text-slate-400">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono">
          <span className="text-slate-300">VEERATECH UNIVERSAL BMS PLATFORM</span>
          <span className="text-[11px] text-slate-500">
            Manual &amp; USB Auto-Verified Calibration Gate
          </span>
        </div>
      </footer>
    </div>
  );
};
