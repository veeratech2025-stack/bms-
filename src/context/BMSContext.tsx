import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import {
  BMSBrandId,
  BatteryChemistry,
  BatteryState,
  BMSParameters,
  DeviceInfo,
  LogEntry,
  ProtectionAlarm,
  TelemetryPoint
} from '../types/bms';
import {
  computeCellStats,
  evaluateProtections,
  getNominalCellVoltage,
  getPresetParameters,
  PackPreset,
} from '../utils/bms-math';
import {
  BMSBrandProfile,
  buildDeviceInfoForBrand,
  getBrandProfile,
} from '../utils/bms-profiles';
import {
  ManualBMSInput,
  ManualInputResult,
  computeBalancingFlags,
  determineMosCutoffs,
  parseAndApplySingleCellVoltage,
  parseAndValidateManualInput,
} from '../utils/bms-input';
import {
  ResolvedBatteryConfig,
  shouldAutoStartWorkspace,
} from '../utils/home-setup';
import { UsbVerificationResult } from '../utils/usb-bms';
import { audioBuzzer } from '../utils/audio';

interface BMSContextType {
  state: BatteryState;
  params: BMSParameters;
  history: TelemetryPoint[];
  logs: LogEntry[];
  simTargetCurrent: number;
  simAmbientTemp: number;
  simPaused: boolean;
  isSimulatorDrawerOpen: boolean;
  selectedTab: string;
  isDeviceModalOpen: boolean;
  // Actions
  setSelectedTab: (tab: string) => void;
  setSimTargetCurrent: (current: number) => void;
  setSimAmbientTemp: (temp: number) => void;
  setSimPaused: (paused: boolean | ((p: boolean) => boolean)) => void;
  setIsSimulatorDrawerOpen: (open: boolean) => void;
  setIsDeviceModalOpen: (open: boolean) => void;
  toggleChargeMos: (state?: boolean) => void;
  toggleDischargeMos: (state?: boolean) => void;
  toggleBalanceMos: (state?: boolean) => void;
  toggleHeatingMos: (state?: boolean) => void;
  toggleBuzzer: () => void;
  updateParams: (newParams: Partial<BMSParameters>) => { success: boolean; message?: string };
  resetParamsToDefault: () => void;
  switchConfiguration: (
    chemistry: BatteryChemistry,
    cellCount: number,
    capacityAh?: number,
    options?: {
      chargeOcpA?: number;
      dischargeOcpA?: number;
      defaultCurrentA?: number;
      nominalVoltage?: number;
      protocol?: DeviceInfo['protocol'];
      presetId?: string;
      brandId?: BMSBrandId;
    }
  ) => void;
  applyPackPreset: (preset: PackPreset, opts?: { switchBrand?: boolean }) => void;
  activePresetId: string;
  activeBrandId: BMSBrandId;
  activeBrand: BMSBrandProfile;
  selectBrand: (brandId: BMSBrandId) => void;
  injectFault: (faultType: 'covp' | 'cuvp' | 'imbalance' | 'chg_ocp' | 'dsg_ocp' | 'freeze' | 'thermal_runaway') => void;
  clearAlarms: () => void;
  reconnectDevice: (device?: Partial<DeviceInfo>) => void;
  disconnectDevice: () => void;
  exportConfigJson: () => void;
  importConfigJson: (jsonStr: string) => boolean;
  clearHistory: () => void;
  applyManualData: (input: ManualBMSInput) => ManualInputResult;
  applySingleCellVoltage: (cellIndex: number, rawVoltage: string) => ManualInputResult;
  lastManualUpdateAt: string | null;
  isConfigured: boolean;
  lastUsbVerification: UsbVerificationResult | null;
  completeHomeSetup: (
    brandId: BMSBrandId,
    battery: ResolvedBatteryConfig,
    usbVerification?: UsbVerificationResult | null
  ) => void;
  returnToHome: () => void;
}

const BMSContext = createContext<BMSContextType | null>(null);

const DEFAULT_DEVICE: DeviceInfo = buildDeviceInfoForBrand('daly', {
  chemistry: 'LiFePO4',
  cellCount: 16,
  capacityAh: 100,
  voltage: 53.3,
  dischargeOcpA: 120,
  protocol: 'BLE 5.0',
});

export const BMSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [params, setParams] = useState<BMSParameters>(() => getPresetParameters('LiFePO4', 16));
  const [simTargetCurrent, setSimTargetCurrent] = useState<number>(18.5); // Default +18.5A charging
  const [simAmbientTemp, setSimAmbientTemp] = useState<number>(24); // 24°C
  const [simPaused, setSimPaused] = useState<boolean>(true);
  const [activePresetId, setActivePresetId] = useState<string>('std-48v-16s-lfp');
  const [activeBrandId, setActiveBrandId] = useState<BMSBrandId>('daly');
  const activeBrand = getBrandProfile(activeBrandId);
  const activeBrandIdRef = useRef<BMSBrandId>(activeBrandId);
  const [lastManualUpdateAt, setLastManualUpdateAt] = useState<string | null>(null);
  const [isSimulatorDrawerOpen, setIsSimulatorDrawerOpen] = useState<boolean>(false);
  const [isDeviceModalOpen, setIsDeviceModalOpen] = useState<boolean>(false);
  const [selectedTab, setSelectedTab] = useState<string>('dashboard');
  const [isConfigured, setIsConfigured] = useState<boolean>(() =>
    typeof window !== 'undefined' ? shouldAutoStartWorkspace(window.location.search) : false
  );
  const [lastUsbVerification, setLastUsbVerification] = useState<UsbVerificationResult | null>(null);

  useEffect(() => {
    activeBrandIdRef.current = activeBrandId;
  }, [activeBrandId]);

  // Logs
  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'log-1',
      timestamp: new Date(Date.now() - 120000).toLocaleTimeString(),
      type: 'info',
      message: 'Veeratech Universal BMS platform initialized — awaiting controller and battery configuration',
    },
    {
      id: 'log-2',
      timestamp: new Date(Date.now() - 60000).toLocaleTimeString(),
      type: 'switch',
      message: 'Charge and Discharge protection switches armed (Standby)',
    },
  ]);

  // Telemetry History for charts
  const [history, setHistory] = useState<TelemetryPoint[]>(() => {
    const pts: TelemetryPoint[] = [];
    const now = Date.now();
    for (let i = 20; i >= 0; i--) {
      const t = now - i * 3000;
      pts.push({
        time: new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
        timestamp: t,
        voltage: 53.28 + (Math.sin(i) * 0.05),
        current: 18.5 + (Math.cos(i) * 0.2),
        soc: 82 + (20 - i) * 0.05,
        power: Math.round(53.28 * 18.5),
        deltaMv: 14 + Math.round(Math.sin(i) * 3),
        maxTemp: 26.5,
      });
    }
    return pts;
  });

  // Battery State
  const [state, setState] = useState<BatteryState>(() => {
    // Generate initial 16 LiFePO4 cells around 3.330V
    const initialCellVoltages = Array.from({ length: 16 }, (_, idx) => {
      // Natural slight cell variations (10-18mV delta)
      const offset = (Math.sin(idx * 1.5) * 0.007) + (idx === 3 ? 0.009 : 0) - (idx === 11 ? 0.006 : 0);
      return Number((3.330 + offset).toFixed(4));
    });

    const resistances = Array.from({ length: 16 }, (_, idx) => {
      return Number((0.26 + (idx % 3) * 0.03).toFixed(2));
    });

    const totalV = Number(initialCellVoltages.reduce((a, b) => a + b, 0).toFixed(3));

    return {
      soc: 84.5,
      soh: 99,
      voltage: totalV,
      current: 18.5,
      power: Number((totalV * 18.5).toFixed(1)),
      remainingCapacityAh: 84.5,
      cycles: 124,
      cellVoltages: initialCellVoltages,
      cellResistances: resistances,
      temperatures: {
        t1Mos: 31.5,
        t2Battery1: 25.2,
        t3Battery2: 25.8,
        t4Ambient: 24.0,
      },
      balancingCells: Array(16).fill(false),
      chargeMosOn: true,
      dischargeMosOn: true,
      balanceMosOn: true,
      heatingMosOn: false,
      buzzerEnabled: true,
      connectionStatus: 'connected',
      deviceInfo: DEFAULT_DEVICE,
      activeAlarms: [],
    };
  });

  const stateRef = useRef(state);
  stateRef.current = state;

  const paramsRef = useRef(params);
  paramsRef.current = params;

  const simTargetCurrentRef = useRef(simTargetCurrent);
  simTargetCurrentRef.current = simTargetCurrent;

  const simAmbientTempRef = useRef(simAmbientTemp);
  simAmbientTempRef.current = simAmbientTemp;

  const simPausedRef = useRef(simPaused);
  simPausedRef.current = simPaused;

  const addLog = useCallback((type: LogEntry['type'], message: string) => {
    setLogs((prev) => [
      {
        id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
        timestamp: new Date().toLocaleTimeString(),
        type,
        message,
      },
      ...prev.slice(0, 79), // Keep latest 80 logs
    ]);
  }, []);

  // MOS Switch Toggles
  const toggleChargeMos = useCallback((explicitState?: boolean) => {
    setState((prev) => {
      const next = explicitState !== undefined ? explicitState : !prev.chargeMosOn;
      audioBuzzer.playBeep(next ? 1400 : 700);
      addLog('switch', `Charge MOSFET gate switched to ${next ? 'CLOSED (ON)' : 'OPEN (OFF)'}`);
      return { ...prev, chargeMosOn: next };
    });
  }, [addLog]);

  const toggleDischargeMos = useCallback((explicitState?: boolean) => {
    setState((prev) => {
      const next = explicitState !== undefined ? explicitState : !prev.dischargeMosOn;
      audioBuzzer.playBeep(next ? 1400 : 700);
      addLog('switch', `Discharge MOSFET gate switched to ${next ? 'CLOSED (ON)' : 'OPEN (OFF)'}`);
      return { ...prev, dischargeMosOn: next };
    });
  }, [addLog]);

  const toggleBalanceMos = useCallback((explicitState?: boolean) => {
    setState((prev) => {
      const next = explicitState !== undefined ? explicitState : !prev.balanceMosOn;
      audioBuzzer.playBeep(1200);
      addLog('switch', `Active Balancing Equalizer toggled ${next ? 'ENABLED' : 'DISABLED'}`);
      return { ...prev, balanceMosOn: next };
    });
  }, [addLog]);

  const toggleHeatingMos = useCallback((explicitState?: boolean) => {
    setState((prev) => {
      const next = explicitState !== undefined ? explicitState : !prev.heatingMosOn;
      audioBuzzer.playBeep(next ? 1600 : 900);
      addLog('switch', `Self-Heating Film switch toggled ${next ? 'ON' : 'OFF'}`);
      return { ...prev, heatingMosOn: next };
    });
  }, [addLog]);

  const toggleBuzzer = useCallback(() => {
    setState((prev) => {
      const next = !prev.buzzerEnabled;
      audioBuzzer.enabled = next;
      if (next) audioBuzzer.playBeep(1500, 100);
      return { ...prev, buzzerEnabled: next };
    });
  }, []);

  // Clear Alarms
  const clearAlarms = useCallback(() => {
    setState((prev) => {
      audioBuzzer.playBeep(1100);
      addLog('info', 'All protection alarms manually acknowledged and cleared');
      return { ...prev, activeAlarms: [] };
    });
  }, [addLog]);

  // Fault Injection for Testing BMS Protections
  const injectFault = useCallback((faultType: 'covp' | 'cuvp' | 'imbalance' | 'chg_ocp' | 'dsg_ocp' | 'freeze' | 'thermal_runaway') => {
    setState((prev) => {
      const cellVoltages = [...prev.cellVoltages];
      const temps = { ...prev.temperatures };
      let newCurrent = prev.current;
      const currentParams = paramsRef.current;

      audioBuzzer.playAlarmBuzzer();

      switch (faultType) {
        case 'covp': {
          // Push cell 3 above overvoltage threshold
          cellVoltages[2] = Number((currentParams.cellOverVoltageProtect + 0.05).toFixed(4));
          addLog('alarm', `Fault Injected: Cell #3 spiked to ${cellVoltages[2]}V (Triggering COVP)`);
          break;
        }
        case 'cuvp': {
          // Drop cell 1 below undervoltage threshold
          cellVoltages[0] = Number((currentParams.cellUnderVoltageProtect - 0.08).toFixed(4));
          addLog('alarm', `Fault Injected: Cell #1 dropped to ${cellVoltages[0]}V (Triggering CUVP)`);
          break;
        }
        case 'imbalance': {
          // Create severe cell delta (>120mV)
          cellVoltages[4] = Number((cellVoltages[4] + 0.09).toFixed(4));
          cellVoltages[7] = Number((cellVoltages[7] - 0.08).toFixed(4));
          addLog('warning', `Fault Injected: Artificial delta injected between Cell #5 and #8`);
          break;
        }
        case 'chg_ocp': {
          newCurrent = currentParams.chargeOverCurrentProtect + 15;
          setSimTargetCurrent(newCurrent);
          addLog('alarm', `Fault Injected: Charging current surged to ${newCurrent}A (Triggering CHG OCP)`);
          break;
        }
        case 'dsg_ocp': {
          newCurrent = -(currentParams.dischargeOverCurrentProtect + 25);
          setSimTargetCurrent(newCurrent);
          addLog('alarm', `Fault Injected: Discharge load spiked to ${newCurrent}A (Triggering DSG OCP)`);
          break;
        }
        case 'freeze': {
          temps.t2Battery1 = -5.0;
          temps.t3Battery2 = -3.5;
          setSimAmbientTemp(-10);
          addLog('alarm', `Fault Injected: Battery temp cooled to -5°C while charging (Triggering Freeze Protection)`);
          break;
        }
        case 'thermal_runaway': {
          temps.t1Mos = 92.0;
          temps.t2Battery1 = 68.0;
          temps.t3Battery2 = 71.0;
          addLog('alarm', `Fault Injected: Thermal runaway simulated - T1 MOS heatsink at 92°C`);
          break;
        }
      }

      const totalV = Number(cellVoltages.reduce((a, b) => a + b, 0).toFixed(3));
      const activeAlarms = evaluateProtections(
        {
          cellVoltages,
          voltage: totalV,
          current: newCurrent,
          temperatures: temps,
          chargeMosOn: prev.chargeMosOn,
          dischargeMosOn: prev.dischargeMosOn,
        },
        currentParams
      );
      const { autoCutCharge, autoCutDischarge } = determineMosCutoffs(activeAlarms);
      const nextChargeMos = autoCutCharge ? false : prev.chargeMosOn;
      const nextDischargeMos = autoCutDischarge ? false : prev.dischargeMosOn;
      const balancingCells = computeBalancingFlags(cellVoltages, prev.balanceMosOn, currentParams);

      if (autoCutCharge && prev.chargeMosOn) {
        addLog('alarm', 'CRITICAL SAFETY TRIP: Charge MOS forced OPEN to protect pack');
      }
      if (autoCutDischarge && prev.dischargeMosOn) {
        addLog('alarm', 'CRITICAL SAFETY TRIP: Discharge MOS forced OPEN to protect pack');
      }

      return {
        ...prev,
        cellVoltages,
        balancingCells,
        temperatures: temps,
        current: newCurrent,
        voltage: totalV,
        power: Number((totalV * newCurrent).toFixed(1)),
        activeAlarms,
        chargeMosOn: nextChargeMos,
        dischargeMosOn: nextDischargeMos,
      };
    });
  }, [addLog]);

  // Manual Data Submission (User inputs values and clicks Enter)
  const applyManualData = useCallback((input: ManualBMSInput): ManualInputResult => {
    const current = stateRef.current;
    const currentParams = paramsRef.current;
    const result = parseAndValidateManualInput(input, current, currentParams);

    if (!result.valid || !result.nextState) {
      audioBuzzer.playBeep(450, 120);
      return result;
    }

    const { autoCutCharge, autoCutDischarge, ...patch } = result.nextState;
    const updatedVoltages = patch.cellVoltages ?? current.cellVoltages;
    const updatedVoltage = patch.voltage ?? current.voltage;
    const updatedCurrent = patch.current ?? current.current;
    const updatedSoc = patch.soc ?? current.soc;
    const updatedPower = patch.power ?? current.power;
    const updatedTemps = patch.temperatures ?? current.temperatures;
    const updatedAlarms = patch.activeAlarms ?? [];

    setState((prev) => ({
      ...prev,
      ...patch,
    }));

    setSimTargetCurrent(updatedCurrent);
    setSimAmbientTemp(updatedTemps.t4Ambient);
    setLastManualUpdateAt(new Date().toLocaleTimeString());

    const stats = computeCellStats(updatedVoltages);
    const newPoint: TelemetryPoint = {
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      timestamp: Date.now(),
      voltage: updatedVoltage,
      current: updatedCurrent,
      soc: updatedSoc,
      power: updatedPower,
      deltaMv: stats.deltaMilliVolts,
      maxTemp: Math.max(updatedTemps.t1Mos, updatedTemps.t2Battery1, updatedTemps.t3Battery2),
    };
    setHistory((prev) => [...prev.slice(-59), newPoint]);

    addLog(
      updatedAlarms.length > 0 ? 'alarm' : 'info',
      `Manual data entered: ${updatedVoltage.toFixed(2)}V, ${updatedCurrent >= 0 ? '+' : ''}${updatedCurrent.toFixed(1)}A, SOC ${updatedSoc.toFixed(1)}%, T1 ${updatedTemps.t1Mos.toFixed(1)}°C`
    );

    if (autoCutCharge && current.chargeMosOn) {
      addLog('alarm', 'CRITICAL SAFETY TRIP: Charge MOS forced OPEN on manual input');
    }
    if (autoCutDischarge && current.dischargeMosOn) {
      addLog('alarm', 'CRITICAL SAFETY TRIP: Discharge MOS forced OPEN on manual input');
    }

    if (updatedAlarms.some((a) => a.severity === 'critical')) {
      audioBuzzer.playAlarmBuzzer();
    } else {
      audioBuzzer.playBeep(1500, 90);
    }

    return result;
  }, [addLog]);

  // Single Cell Voltage Manual Entry
  const applySingleCellVoltage = useCallback((cellIndex: number, rawVoltage: string): ManualInputResult => {
    const current = stateRef.current;
    const currentParams = paramsRef.current;
    const result = parseAndApplySingleCellVoltage(cellIndex, rawVoltage, current, currentParams);

    if (!result.valid || !result.nextState) {
      audioBuzzer.playBeep(450, 120);
      return result;
    }

    const { autoCutCharge, autoCutDischarge, ...patch } = result.nextState;
    const updatedVoltages = patch.cellVoltages ?? current.cellVoltages;
    const updatedVoltage = patch.voltage ?? current.voltage;
    const updatedAlarms = patch.activeAlarms ?? [];

    setState((prev) => ({
      ...prev,
      ...patch,
    }));

    setLastManualUpdateAt(new Date().toLocaleTimeString());

    const stats = computeCellStats(updatedVoltages);
    const newPoint: TelemetryPoint = {
      time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      timestamp: Date.now(),
      voltage: updatedVoltage,
      current: current.current,
      soc: current.soc,
      power: patch.power ?? current.power,
      deltaMv: stats.deltaMilliVolts,
      maxTemp: Math.max(current.temperatures.t1Mos, current.temperatures.t2Battery1, current.temperatures.t3Battery2),
    };
    setHistory((prev) => [...prev.slice(-59), newPoint]);

    addLog(
      updatedAlarms.length > 0 ? 'alarm' : 'info',
      `Cell #${cellIndex + 1} voltage set to ${updatedVoltages[cellIndex].toFixed(3)}V (Pack: ${updatedVoltage.toFixed(2)}V, ΔV: ${stats.deltaMilliVolts}mV)`
    );

    if (autoCutCharge && current.chargeMosOn) {
      addLog('alarm', 'CRITICAL SAFETY TRIP: Charge MOS forced OPEN on cell voltage entry');
    }
    if (autoCutDischarge && current.dischargeMosOn) {
      addLog('alarm', 'CRITICAL SAFETY TRIP: Discharge MOS forced OPEN on cell voltage entry');
    }

    if (updatedAlarms.some((a) => a.severity === 'critical')) {
      audioBuzzer.playAlarmBuzzer();
    } else {
      audioBuzzer.playBeep(1500, 90);
    }

    return result;
  }, [addLog]);

  // Update Parameters
  const updateParams = useCallback((newParams: Partial<BMSParameters>) => {
    setParams((prev) => {
      const merged: BMSParameters = { ...prev, ...newParams };
      // Keep pack cutoff voltages synced with cell count and cell cutoff voltages
      merged.packOverVoltageProtect = Number((merged.cellOverVoltageProtect * merged.cellCount).toFixed(2));
      merged.packUnderVoltageProtect = Number((merged.cellUnderVoltageProtect * merged.cellCount).toFixed(2));

      if (merged.cellCount !== prev.cellCount || merged.chemistry !== prev.chemistry) {
        const baseNominalV = getNominalCellVoltage(merged.chemistry);
        const resizedCells = Array.from({ length: merged.cellCount }, (_, idx) =>
          Number((baseNominalV + Math.sin(idx * 1.7) * 0.005).toFixed(4))
        );
        const totalV = Number(resizedCells.reduce((a, b) => a + b, 0).toFixed(3));
        const nextDevice = buildDeviceInfoForBrand(activeBrandIdRef.current, {
          chemistry: merged.chemistry,
          cellCount: merged.cellCount,
          capacityAh: merged.totalCapacityAh,
          voltage: totalV,
          dischargeOcpA: merged.dischargeOverCurrentProtect,
        });
        setActivePresetId('custom');
        setState((s) => ({
          ...s,
          cellVoltages: resizedCells,
          cellResistances: Array.from({ length: merged.cellCount }, (_, idx) => Number((0.25 + (idx % 4) * 0.02).toFixed(2))),
          balancingCells: Array(merged.cellCount).fill(false),
          voltage: totalV,
          power: Number((totalV * s.current).toFixed(1)),
          remainingCapacityAh: Number(((s.soc / 100) * merged.totalCapacityAh).toFixed(2)),
          deviceInfo: nextDevice,
        }));
      }

      addLog('info', `${getBrandProfile(activeBrandIdRef.current).shortName} parameters written to controller EEPROM`);
      audioBuzzer.playBeep(1600, 90);
      return merged;
    });
    return { success: true };
  }, [addLog]);

  const resetParamsToDefault = useCallback(() => {
    setParams(getPresetParameters(params.chemistry, params.cellCount));
    addLog('warning', `${getBrandProfile(activeBrandIdRef.current).shortName} parameters reset to factory defaults`);
    audioBuzzer.playBeep(900, 120);
  }, [params.chemistry, params.cellCount, addLog]);

  // Switch prominent BMS brand / controller platform while keeping active battery pack parameters
  const selectBrand = useCallback(
    (brandId: BMSBrandId) => {
      const brand = getBrandProfile(brandId);
      setActiveBrandId(brandId);
      activeBrandIdRef.current = brandId;
      setState((prev) => {
        const currentParams = paramsRef.current;
        const nextDevice = buildDeviceInfoForBrand(brandId, {
          chemistry: currentParams.chemistry,
          cellCount: currentParams.cellCount,
          capacityAh: currentParams.totalCapacityAh,
          voltage: prev.voltage,
          dischargeOcpA: currentParams.dischargeOverCurrentProtect,
        });
        return {
          ...prev,
          connectionStatus: 'connected',
          deviceInfo: nextDevice,
        };
      });
      addLog(
        'info',
        `Switched BMS controller to ${brand.fullName} (${brand.topology} • ${brand.balancingSpec} • ${brand.defaultProtocol})`
      );
      audioBuzzer.playBeep(1450, 75);
    },
    [addLog]
  );

  // Switch Configuration (supports all chemistries & 12V-900V pack classes across any BMS brand)
  const switchConfiguration = useCallback(
    (
      chemistry: BatteryChemistry,
      cellCount: number,
      capacityAh?: number,
      options?: {
        chargeOcpA?: number;
        dischargeOcpA?: number;
        defaultCurrentA?: number;
        nominalVoltage?: number;
        protocol?: DeviceInfo['protocol'];
        presetId?: string;
        brandId?: BMSBrandId;
      }
    ) => {
      const newParams = getPresetParameters(chemistry, cellCount, {
        totalCapacityAh: capacityAh,
        chargeOverCurrentProtect: options?.chargeOcpA,
        dischargeOverCurrentProtect: options?.dischargeOcpA,
      });
      setParams(newParams);

      const resolvedBrandId = options?.brandId ?? activeBrandIdRef.current;
      if (options?.brandId) {
        setActiveBrandId(options.brandId);
        activeBrandIdRef.current = options.brandId;
      }

      const isHvEv = cellCount >= 80;
      const defaultPerCell =
        options?.nominalVoltage !== undefined
          ? options.nominalVoltage / cellCount
          : getNominalCellVoltage(chemistry);

      const cellVoltages = Array.from({ length: cellCount }, (_, idx) => {
        const jitter = Math.sin(idx * 1.9) * 0.006;
        return Number((defaultPerCell + jitter).toFixed(4));
      });

      const resistances = Array.from({ length: cellCount }, (_, idx) =>
        Number((0.24 + (idx % 4) * 0.02).toFixed(2))
      );
      const totalV = Number(cellVoltages.reduce((a, b) => a + b, 0).toFixed(3));
      const initialCurrent = options?.defaultCurrentA ?? (isHvEv ? 120 : 18.5);

      setSimTargetCurrent(initialCurrent);
      if (options?.presetId) {
        setActivePresetId(options.presetId);
      } else {
        setActivePresetId('custom');
      }

      const nextSoc = 85;
      const nextCapAh = Number((newParams.totalCapacityAh * (nextSoc / 100)).toFixed(2));
      const nextPower = Number((totalV * initialCurrent).toFixed(1));
      const nextDevice = buildDeviceInfoForBrand(resolvedBrandId, {
        chemistry,
        cellCount,
        capacityAh: newParams.totalCapacityAh,
        voltage: totalV,
        dischargeOcpA: newParams.dischargeOverCurrentProtect,
        protocol: options?.protocol,
      });

      setState((prev) => ({
        ...prev,
        cellVoltages,
        cellResistances: resistances,
        balancingCells: Array(cellCount).fill(false),
        voltage: totalV,
        current: initialCurrent,
        remainingCapacityAh: nextCapAh,
        soc: nextSoc,
        power: nextPower,
        chargeMosOn: true,
        dischargeMosOn: true,
        activeAlarms: [],
        deviceInfo: nextDevice,
      }));

      // Seed fresh telemetry history baseline around new pack voltage/current
      const now = Date.now();
      const freshHistory: TelemetryPoint[] = Array.from({ length: 12 }, (_, idx) => {
        const i = 11 - idx;
        const t = now - i * 3000;
        const vPoint = Number((totalV + Math.sin(i) * (isHvEv ? 0.4 : 0.04)).toFixed(2));
        return {
          time: new Date(t).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          timestamp: t,
          voltage: vPoint,
          current: initialCurrent,
          soc: nextSoc,
          power: Math.round(vPoint * initialCurrent),
          deltaMv: 12,
          maxTemp: 28.0,
        };
      });
      setHistory(freshHistory);

      const energyKwh = ((totalV * newParams.totalCapacityAh) / 1000).toFixed(1);
      addLog(
        'info',
        `[${nextDevice.brandName}] Configured ${cellCount}S ${chemistry} pack (${Math.round(totalV)}V / ${newParams.totalCapacityAh}Ah / ${energyKwh} kWh, Max ${newParams.dischargeOverCurrentProtect}A)`
      );
      audioBuzzer.playBeep(1500, 80);
    },
    [addLog]
  );

  const applyPackPreset = useCallback(
    (preset: PackPreset, opts?: { switchBrand?: boolean }) => {
      switchConfiguration(preset.chemistry, preset.cellCount, preset.capacityAh, {
        chargeOcpA: preset.chargeOcpA,
        dischargeOcpA: preset.dischargeOcpA,
        defaultCurrentA: preset.defaultCurrentA,
        nominalVoltage: preset.nominalVoltage,
        protocol: preset.protocol,
        presetId: preset.id,
        brandId: opts?.switchBrand ? preset.recommendedBrandId : undefined,
      });
    },
    [switchConfiguration]
  );

  const completeHomeSetup = useCallback(
    (
      brandId: BMSBrandId,
      battery: ResolvedBatteryConfig,
      usbVerification?: UsbVerificationResult | null
    ) => {
      const brand = getBrandProfile(brandId);
      switchConfiguration(battery.chemistry, battery.cellCount, battery.capacityAh, {
        chargeOcpA: battery.chargeOcpA,
        dischargeOcpA: battery.dischargeOcpA,
        defaultCurrentA: battery.defaultCurrentA,
        nominalVoltage: battery.nominalVoltageV,
        protocol: usbVerification ? usbVerification.usbMeta.transport : battery.protocol ?? brand.defaultProtocol,
        presetId: battery.presetId,
        brandId,
      });
      setLastUsbVerification(usbVerification ?? null);
      setSelectedTab('dashboard');
      setIsConfigured(true);
      if (usbVerification) {
        addLog(
          'info',
          `Veeratech USB Verified (${usbVerification.usbMeta.chipset} @ ${usbVerification.usbMeta.baudRate} baud): ${brand.fullName} · ${battery.chemistry} · ${battery.cellCount}S`
        );
      } else {
        addLog(
          'info',
          `Veeratech session started: ${brand.fullName} + ${battery.label}`
        );
      }
    },
    [switchConfiguration, addLog]
  );

  const returnToHome = useCallback(() => {
    setIsSimulatorDrawerOpen(false);
    setIsDeviceModalOpen(false);
    setIsConfigured(false);
  }, []);

  // Connect / Disconnect
  const reconnectDevice = useCallback((customDevice?: Partial<DeviceInfo>) => {
    if (customDevice?.brandId) {
      setActiveBrandId(customDevice.brandId);
      activeBrandIdRef.current = customDevice.brandId;
    }
    setState((prev) => ({
      ...prev,
      connectionStatus: 'connecting',
    }));
    setTimeout(() => {
      setState((prev) => ({
        ...prev,
        connectionStatus: 'connected',
        deviceInfo: { ...prev.deviceInfo, ...(customDevice || {}) },
      }));
      audioBuzzer.playBeep(1500, 100);
      addLog('info', `Successfully paired with ${customDevice?.name || DEFAULT_DEVICE.name}`);
    }, 600);
  }, [addLog]);

  const disconnectDevice = useCallback(() => {
    setState((prev) => ({
      ...prev,
      connectionStatus: 'disconnected',
    }));
    audioBuzzer.playBeep(600, 100);
    addLog('warning', 'Device disconnected from BMS communication link');
  }, [addLog]);

  const exportConfigJson = useCallback(() => {
    const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify({
      bmsBrand: activeBrandIdRef.current,
      ...params,
    }, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', `veeratech_${activeBrandIdRef.current}_config_${params.chemistry}_${params.cellCount}S.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    addLog('info', 'Exported Veeratech BMS parameters profile as JSON');
  }, [params, addLog]);

  const importConfigJson = useCallback((jsonStr: string) => {
    try {
      const parsed = JSON.parse(jsonStr) as BMSParameters;
      if (parsed.cellCount && parsed.chemistry) {
        setParams(parsed);
        addLog('info', 'Loaded and applied BMS parameter profile from JSON');
        audioBuzzer.playBeep(1400);
        return true;
      }
      return false;
    } catch {
      return false;
    }
  }, [addLog]);

  const clearHistory = useCallback(() => {
    setHistory([]);
    addLog('info', 'Telemetry chart history cleared');
  }, [addLog]);

  // Main BMS Physics & Telemetry Loop (Runs every 1 second)
  useEffect(() => {
    const timer = setInterval(() => {
      if (simPausedRef.current) return;

      setState((prevState) => {
        if (prevState.connectionStatus !== 'connected') return prevState;

        const currentParams = paramsRef.current;
        const targetCurrent = simTargetCurrentRef.current;
        const ambientTemp = simAmbientTempRef.current;

        // Effective Current considering MOSFET gates:
        let effectiveCurrent = 0;
        if (targetCurrent > 0) {
          // Charging requested: allowed only if Charge MOS is closed
          if (prevState.chargeMosOn) {
            effectiveCurrent = targetCurrent;
          }
        } else if (targetCurrent < 0) {
          // Discharging requested: allowed only if Discharge MOS is closed
          if (prevState.dischargeMosOn) {
            effectiveCurrent = targetCurrent;
          }
        }

        // Calculate Coulomb integration (Ah)
        // 1 sec = 1/3600 hour
        const deltaAh = (effectiveCurrent * 1) / 3600;
        let newCapacityAh = Math.max(0, Math.min(currentParams.totalCapacityAh, prevState.remainingCapacityAh + deltaAh));
        let newSoc = Number(((newCapacityAh / currentParams.totalCapacityAh) * 100).toFixed(1));

        // Evaluate Cell Balancing
        const stats = computeCellStats(prevState.cellVoltages);
        const balancingCells = [...prevState.balancingCells];

        // Active equalizer logic: if balance MOS is on, and max cell > balanceStartVoltage,
        // and cell is > (minVoltage + balanceDeltaThreshold), active balancing engages!
        const canBalance = prevState.balanceMosOn && stats.maxVoltage >= currentParams.balanceStartVoltage;

        const updatedVoltages = prevState.cellVoltages.map((v, idx) => {
          let cellV = v;

          // Impact of charge/discharge current on cell voltage (Internal resistance drop + SOC drift)
          const rInternal = (prevState.cellResistances[idx] || 0.28) / 1000; // Ohms
          const irDrop = effectiveCurrent * rInternal * 0.05; // dynamic reaction

          // Slight voltage trend scaled by C-rate so both 100Ah and 200Ah HV packs drift realistically
          const cRate = Math.abs(effectiveCurrent) / Math.max(10, currentParams.totalCapacityAh);
          if (effectiveCurrent > 0) {
            cellV += 0.0005 * cRate;
          } else if (effectiveCurrent < 0) {
            cellV -= 0.0005 * cRate;
          }

          // Active balancing equalization:
          // Bleed/transfer small current from high cells to equalize
          if (canBalance && v >= stats.minVoltage + currentParams.balanceDeltaThreshold) {
            balancingCells[idx] = true;
            cellV -= 0.0004; // bleed high cell
          } else {
            balancingCells[idx] = false;
          }

          // Natural small thermal/fluctuation noise (+/- 0.2mV)
          cellV += (Math.random() - 0.5) * 0.0004;

          return Number(Math.max(1.5, Math.min(4.45, cellV)).toFixed(4));
        });

        const newTotalVoltage = Number(updatedVoltages.reduce((a, b) => a + b, 0).toFixed(3));
        const newPower = Number((newTotalVoltage * effectiveCurrent).toFixed(1));

        // Thermal calculations normalized to rated MOSFET current (supports both 100A and 1000A EV packs)
        const loadRatio = Math.abs(effectiveCurrent) / Math.max(50, currentParams.dischargeOverCurrentProtect);
        const heatGenMos = loadRatio * loadRatio * 0.9;
        const heatGenCell = loadRatio * loadRatio * 0.25;

        // If heating MOS is on and battery is cold, heating film adds warmth
        const heatingFilmHeat = prevState.heatingMosOn ? 0.4 : 0;

        const newT1Mos = Number((prevState.temperatures.t1Mos + (ambientTemp + 5 - prevState.temperatures.t1Mos) * 0.02 + heatGenMos).toFixed(1));
        const newT2Batt = Number((prevState.temperatures.t2Battery1 + (ambientTemp - prevState.temperatures.t2Battery1) * 0.01 + heatGenCell + heatingFilmHeat).toFixed(1));
        const newT3Batt = Number((prevState.temperatures.t3Battery2 + (ambientTemp - prevState.temperatures.t3Battery2) * 0.01 + heatGenCell + heatingFilmHeat).toFixed(1));

        const newTemps = {
          t1Mos: newT1Mos,
          t2Battery1: newT2Batt,
          t3Battery2: newT3Batt,
          t4Ambient: ambientTemp,
        };

        // Protection Check
        const candidateState = {
          cellVoltages: updatedVoltages,
          voltage: newTotalVoltage,
          current: effectiveCurrent,
          temperatures: newTemps,
          chargeMosOn: prevState.chargeMosOn,
          dischargeMosOn: prevState.dischargeMosOn,
        };

        const activeAlarms = evaluateProtections(candidateState, currentParams);

        // Auto-cut MOS if critical safety faults occur (Daly Hardware Safety Rule)
        let autoCutCharge = false;
        let autoCutDischarge = false;

        for (const alarm of activeAlarms) {
          if (alarm.id === 'COVP' || alarm.id === 'POVP' || alarm.id === 'COCP' || alarm.id === 'CHG_OTP' || alarm.id === 'CHG_LTP') {
            autoCutCharge = true;
          }
          if (alarm.id === 'CUVP' || alarm.id === 'PUVP' || alarm.id === 'DOCP' || alarm.id === 'DSG_OTP') {
            autoCutDischarge = true;
          }
          if (alarm.id === 'MOS_OTP') {
            autoCutCharge = true;
            autoCutDischarge = true;
          }
        }

        let nextChargeMos = prevState.chargeMosOn;
        let nextDischargeMos = prevState.dischargeMosOn;

        if (autoCutCharge && prevState.chargeMosOn) {
          nextChargeMos = false;
          audioBuzzer.playAlarmBuzzer();
          addLog('alarm', 'CRITICAL SAFETY TRIP: Charge MOS forced OPEN to protect pack');
        }

        if (autoCutDischarge && prevState.dischargeMosOn) {
          nextDischargeMos = false;
          audioBuzzer.playAlarmBuzzer();
          addLog('alarm', 'CRITICAL SAFETY TRIP: Discharge MOS forced OPEN to protect pack');
        }

        // Record Telemetry Point
        const newPoint: TelemetryPoint = {
          time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
          timestamp: Date.now(),
          voltage: newTotalVoltage,
          current: effectiveCurrent,
          soc: newSoc,
          power: newPower,
          deltaMv: stats.deltaMilliVolts,
          maxTemp: Math.max(newTemps.t1Mos, newTemps.t2Battery1, newTemps.t3Battery2),
        };

        setHistory((prev) => [...prev.slice(-59), newPoint]); // keep last 60 data points

        return {
          ...prevState,
          cellVoltages: updatedVoltages,
          balancingCells,
          voltage: newTotalVoltage,
          current: effectiveCurrent,
          power: newPower,
          remainingCapacityAh: Number(newCapacityAh.toFixed(2)),
          soc: newSoc,
          temperatures: newTemps,
          chargeMosOn: nextChargeMos,
          dischargeMosOn: nextDischargeMos,
          activeAlarms,
        };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [addLog]);

  return (
    <BMSContext.Provider
      value={{
        state,
        params,
        history,
        logs,
        simTargetCurrent,
        simAmbientTemp,
        simPaused,
        isSimulatorDrawerOpen,
        selectedTab,
        isDeviceModalOpen,
        setSelectedTab,
        setSimTargetCurrent,
        setSimAmbientTemp,
        setSimPaused,
        setIsSimulatorDrawerOpen,
        setIsDeviceModalOpen,
        toggleChargeMos,
        toggleDischargeMos,
        toggleBalanceMos,
        toggleHeatingMos,
        toggleBuzzer,
        updateParams,
        resetParamsToDefault,
        switchConfiguration,
        applyPackPreset,
        activePresetId,
        activeBrandId,
        activeBrand,
        selectBrand,
        injectFault,
        clearAlarms,
        reconnectDevice,
        disconnectDevice,
        exportConfigJson,
        importConfigJson,
        clearHistory,
        applyManualData,
        applySingleCellVoltage,
        lastManualUpdateAt,
        isConfigured,
        lastUsbVerification,
        completeHomeSetup,
        returnToHome,
      }}
    >
      {children}
    </BMSContext.Provider>
  );
};

export const useBMS = () => {
  const ctx = useContext(BMSContext);
  if (!ctx) throw new Error('useBMS must be used within BMSProvider');
  return ctx;
};
