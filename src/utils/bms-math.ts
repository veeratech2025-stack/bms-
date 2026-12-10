import { BMSBrandId, BatteryChemistry, BatteryState, BMSParameters, DeviceInfo, ProtectionAlarm } from '../types/bms';

export interface CellStats {
  minVoltage: number;
  maxVoltage: number;
  minIndex: number;
  maxIndex: number;
  deltaVoltage: number; // in Volts
  deltaMilliVolts: number; // in mV
  avgVoltage: number;
  totalVoltage: number;
}

/**
 * Calculates detailed statistical metrics for all individual cell voltages.
 */
export function computeCellStats(cellVoltages: number[]): CellStats {
  if (!cellVoltages || cellVoltages.length === 0) {
    return {
      minVoltage: 0,
      maxVoltage: 0,
      minIndex: -1,
      maxIndex: -1,
      deltaVoltage: 0,
      deltaMilliVolts: 0,
      avgVoltage: 0,
      totalVoltage: 0,
    };
  }

  let minVoltage = cellVoltages[0];
  let maxVoltage = cellVoltages[0];
  let minIndex = 0;
  let maxIndex = 0;
  let sum = 0;

  for (let i = 0; i < cellVoltages.length; i++) {
    const v = cellVoltages[i];
    sum += v;
    if (v < minVoltage) {
      minVoltage = v;
      minIndex = i;
    }
    if (v > maxVoltage) {
      maxVoltage = v;
      maxIndex = i;
    }
  }

  const deltaVoltage = maxVoltage - minVoltage;
  const avgVoltage = sum / cellVoltages.length;

  return {
    minVoltage: Number(minVoltage.toFixed(4)),
    maxVoltage: Number(maxVoltage.toFixed(4)),
    minIndex,
    maxIndex,
    deltaVoltage: Number(deltaVoltage.toFixed(4)),
    deltaMilliVolts: Math.round(deltaVoltage * 1000),
    avgVoltage: Number(avgVoltage.toFixed(4)),
    totalVoltage: Number(sum.toFixed(3)),
  };
}

/**
 * Evaluates cell delta severity (typical for LiFePO4: < 30mV is excellent, 30-70mV is acceptable, > 70mV is poor/needs balancing).
 */
export function getDeltaSeverity(deltaMilliVolts: number): 'good' | 'warning' | 'critical' {
  if (deltaMilliVolts <= 30) return 'good';
  if (deltaMilliVolts <= 75) return 'warning';
  return 'critical';
}

/**
 * Estimates time remaining until 100% full (if charging) or 0% empty (if discharging).
 */
export function estimateTimeToFullOrEmpty(
  remainingCapacityAh: number,
  totalCapacityAh: number,
  currentA: number
): { formatted: string; seconds: number; isCharging: boolean; isIdle: boolean } {
  if (Math.abs(currentA) < 0.2) {
    return { formatted: 'Standby / Idle', seconds: 0, isCharging: false, isIdle: true };
  }

  if (currentA > 0) {
    // Charging
    const neededAh = Math.max(0, totalCapacityAh - remainingCapacityAh);
    const hours = neededAh / currentA;
    const totalSecs = Math.round(hours * 3600);
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return {
      formatted: `${h}h ${m.toString().padStart(2, '0')}m to Full`,
      seconds: totalSecs,
      isCharging: true,
      isIdle: false,
    };
  } else {
    // Discharging
    const dischargeCurrent = Math.abs(currentA);
    const hours = remainingCapacityAh / dischargeCurrent;
    const totalSecs = Math.round(hours * 3600);
    const h = Math.floor(hours);
    const m = Math.floor((hours - h) * 60);
    return {
      formatted: `${h}h ${m.toString().padStart(2, '0')}m to Empty`,
      seconds: totalSecs,
      isCharging: false,
      isIdle: false,
    };
  }
}

/**
 * Checks all BMS protection triggers against current pack state and parameters.
 */
export function evaluateProtections(
  state: Pick<BatteryState, 'cellVoltages' | 'voltage' | 'current' | 'temperatures' | 'chargeMosOn' | 'dischargeMosOn'>,
  params: BMSParameters
): ProtectionAlarm[] {
  const alarms: ProtectionAlarm[] = [];
  const now = new Date().toLocaleTimeString();
  const stats = computeCellStats(state.cellVoltages);

  // 1. Cell Overvoltage Protection (COVP)
  if (stats.maxVoltage >= params.cellOverVoltageProtect) {
    alarms.push({
      id: 'COVP',
      code: 'E01-COVP',
      title: 'Cell Over-Voltage Protection',
      severity: 'critical',
      timestamp: now,
      description: `Cell #${stats.maxIndex + 1} reached ${stats.maxVoltage.toFixed(3)}V (threshold: ${params.cellOverVoltageProtect.toFixed(3)}V). Charge MOS should cut.`,
      triggerValue: `${stats.maxVoltage.toFixed(3)} V`,
      thresholdValue: `${params.cellOverVoltageProtect.toFixed(3)} V`,
    });
  }

  // 2. Cell Undervoltage Protection (CUVP)
  if (stats.minVoltage <= params.cellUnderVoltageProtect) {
    alarms.push({
      id: 'CUVP',
      code: 'E02-CUVP',
      title: 'Cell Under-Voltage Protection',
      severity: 'critical',
      timestamp: now,
      description: `Cell #${stats.minIndex + 1} dropped to ${stats.minVoltage.toFixed(3)}V (threshold: ${params.cellUnderVoltageProtect.toFixed(3)}V). Discharge MOS should cut.`,
      triggerValue: `${stats.minVoltage.toFixed(3)} V`,
      thresholdValue: `${params.cellUnderVoltageProtect.toFixed(3)} V`,
    });
  }

  // 3. Pack Overvoltage Protection
  if (state.voltage >= params.packOverVoltageProtect) {
    alarms.push({
      id: 'POVP',
      code: 'E03-POVP',
      title: 'Pack Over-Voltage Protection',
      severity: 'critical',
      timestamp: now,
      description: `Total pack voltage reached ${state.voltage.toFixed(2)}V (threshold: ${params.packOverVoltageProtect.toFixed(2)}V).`,
      triggerValue: `${state.voltage.toFixed(2)} V`,
      thresholdValue: `${params.packOverVoltageProtect.toFixed(2)} V`,
    });
  }

  // 4. Pack Undervoltage Protection
  if (state.voltage <= params.packUnderVoltageProtect) {
    alarms.push({
      id: 'PUVP',
      code: 'E04-PUVP',
      title: 'Pack Under-Voltage Protection',
      severity: 'critical',
      timestamp: now,
      description: `Total pack voltage dropped to ${state.voltage.toFixed(2)}V (threshold: ${params.packUnderVoltageProtect.toFixed(2)}V).`,
      triggerValue: `${state.voltage.toFixed(2)} V`,
      thresholdValue: `${params.packUnderVoltageProtect.toFixed(2)} V`,
    });
  }

  // 5. Charge Overcurrent Protection (CHG OCP)
  if (state.current > params.chargeOverCurrentProtect) {
    alarms.push({
      id: 'COCP',
      code: 'E05-COCP',
      title: 'Charge Overcurrent Protection',
      severity: 'critical',
      timestamp: now,
      description: `Charging current ${state.current.toFixed(1)}A exceeded limit of ${params.chargeOverCurrentProtect}A.`,
      triggerValue: `${state.current.toFixed(1)} A`,
      thresholdValue: `${params.chargeOverCurrentProtect} A`,
    });
  }

  // 6. Discharge Overcurrent Protection (DSG OCP)
  if (state.current < -params.dischargeOverCurrentProtect) {
    alarms.push({
      id: 'DOCP',
      code: 'E06-DOCP',
      title: 'Discharge Overcurrent Protection',
      severity: 'critical',
      timestamp: now,
      description: `Discharge current ${Math.abs(state.current).toFixed(1)}A exceeded limit of ${params.dischargeOverCurrentProtect}A.`,
      triggerValue: `${Math.abs(state.current).toFixed(1)} A`,
      thresholdValue: `${params.dischargeOverCurrentProtect} A`,
    });
  }

  // 7. High Temperature Protection
  const maxBattTemp = Math.max(state.temperatures.t2Battery1, state.temperatures.t3Battery2);
  if (state.current > 0.5 && maxBattTemp >= params.chargeHighTempProtect) {
    alarms.push({
      id: 'CHG_OTP',
      code: 'E07-CHG_OTP',
      title: 'Charge High-Temperature Protection',
      severity: 'critical',
      timestamp: now,
      description: `Battery temperature reached ${maxBattTemp.toFixed(1)}°C during charge (limit: ${params.chargeHighTempProtect}°C).`,
      triggerValue: `${maxBattTemp.toFixed(1)} °C`,
      thresholdValue: `${params.chargeHighTempProtect} °C`,
    });
  }

  if (state.current < -0.5 && maxBattTemp >= params.dischargeHighTempProtect) {
    alarms.push({
      id: 'DSG_OTP',
      code: 'E08-DSG_OTP',
      title: 'Discharge High-Temperature Protection',
      severity: 'critical',
      timestamp: now,
      description: `Battery temperature reached ${maxBattTemp.toFixed(1)}°C during discharge (limit: ${params.dischargeHighTempProtect}°C).`,
      triggerValue: `${maxBattTemp.toFixed(1)} °C`,
      thresholdValue: `${params.dischargeHighTempProtect} °C`,
    });
  }

  // 8. Low Temperature Charge Freeze Protection
  const minBattTemp = Math.min(state.temperatures.t2Battery1, state.temperatures.t3Battery2);
  if (state.current > 0.5 && minBattTemp <= params.chargeLowTempProtect) {
    alarms.push({
      id: 'CHG_LTP',
      code: 'E09-CHG_LTP',
      title: 'Charge Low-Temperature Protection (Freeze)',
      severity: 'critical',
      timestamp: now,
      description: `Battery temperature is ${minBattTemp.toFixed(1)}°C. Charging below ${params.chargeLowTempProtect}°C damages lithium cells!`,
      triggerValue: `${minBattTemp.toFixed(1)} °C`,
      thresholdValue: `${params.chargeLowTempProtect} °C`,
    });
  }

  // 9. MOS High Temperature Protection
  if (state.temperatures.t1Mos >= params.mosHighTempProtect) {
    alarms.push({
      id: 'MOS_OTP',
      code: 'E10-MOS_OTP',
      title: 'Power MOSFET Overheat Protection',
      severity: 'critical',
      timestamp: now,
      description: `MOSFET heatsink temperature is ${state.temperatures.t1Mos.toFixed(1)}°C (limit: ${params.mosHighTempProtect}°C).`,
      triggerValue: `${state.temperatures.t1Mos.toFixed(1)} °C`,
      thresholdValue: `${params.mosHighTempProtect} °C`,
    });
  }

  // 10. High Cell Imbalance Warning
  if (stats.deltaMilliVolts >= 90) {
    alarms.push({
      id: 'IMBALANCE',
      code: 'W11-IMBAL',
      title: 'Cell High Imbalance Warning',
      severity: 'warning',
      timestamp: now,
      description: `Cell voltage delta is ${stats.deltaMilliVolts}mV (Max: Cell #${stats.maxIndex + 1} at ${stats.maxVoltage}V, Min: Cell #${stats.minIndex + 1} at ${stats.minVoltage}V).`,
      triggerValue: `${stats.deltaMilliVolts} mV`,
      thresholdValue: '90 mV',
    });
  }

  return alarms;
}

export type PackCategory = 'ev' | 'ess' | 'light_ev' | 'uav';

export interface PackPreset {
  id: string;
  label: string;
  category: PackCategory;
  chemistry: BatteryChemistry;
  cellCount: number;
  capacityAh: number;
  nominalVoltage: number;
  voltageLabel: string;
  energyKwh: number;
  chargeOcpA: number;
  dischargeOcpA: number;
  defaultCurrentA: number;
  protocol: DeviceInfo['protocol'];
  recommendedBrandId: BMSBrandId;
  description: string;
}

export function getNominalCellVoltage(chemistry: BatteryChemistry): number {
  switch (chemistry) {
    case 'LiFePO4':
      return 3.33;
    case 'Li-ion':
      return 3.72;
    case 'LTO':
      return 2.40;
    case 'Na-ion':
      return 3.05;
    case 'LiPo':
      return 3.75;
    case 'Solid-State':
      return 3.85;
  }
}

export const PACK_PRESETS: PackPreset[] = [
  // 1. EV Car & Commercial HV Packs (300V - 900V)
  {
    id: 'ev-300v-90s-lfp',
    label: '300V EV Car Pack (90S LFP)',
    category: 'ev',
    chemistry: 'LiFePO4',
    cellCount: 90,
    capacityAh: 180,
    nominalVoltage: 300,
    voltageLabel: '300V',
    energyKwh: 54.0,
    chargeOcpA: 200,
    dischargeOcpA: 450,
    defaultCurrentA: -85,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'orion',
    description: 'Compact EV 300V class LiFePO4 traction pack',
  },
  {
    id: 'ev-350v-96s-nmc',
    label: '350V EV Car Pack (96S NMC)',
    category: 'ev',
    chemistry: 'Li-ion',
    cellCount: 96,
    capacityAh: 180,
    nominalVoltage: 355,
    voltageLabel: '355V',
    energyKwh: 63.9,
    chargeOcpA: 250,
    dischargeOcpA: 550,
    defaultCurrentA: -110,
    protocol: 'Dual CAN / OBD-II',
    recommendedBrandId: 'orion',
    description: 'Mid-size EV sedan 350V NMC pack (~64 kWh)',
  },
  {
    id: 'ev-400v-108s-nmc',
    label: '400V EV Car Pack (108S NMC)',
    category: 'ev',
    chemistry: 'Li-ion',
    cellCount: 108,
    capacityAh: 200,
    nominalVoltage: 400,
    voltageLabel: '400V',
    energyKwh: 80.0,
    chargeOcpA: 350,
    dischargeOcpA: 750,
    defaultCurrentA: 150,
    protocol: 'Dual CAN / OBD-II',
    recommendedBrandId: 'orion',
    description: 'Standard 400V EV car pack with 150kW DC fast charge',
  },
  {
    id: 'ev-400v-120s-lfp',
    label: '400V EV Car Pack (120S LFP)',
    category: 'ev',
    chemistry: 'LiFePO4',
    cellCount: 120,
    capacityAh: 200,
    nominalVoltage: 400,
    voltageLabel: '400V',
    energyKwh: 80.0,
    chargeOcpA: 300,
    dischargeOcpA: 650,
    defaultCurrentA: 120,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'daly',
    description: 'Long-life 400V LFP automotive traction battery',
  },
  {
    id: 'ev-600v-162s-nmc',
    label: '600V Heavy EV / SUV (162S NMC)',
    category: 'ev',
    chemistry: 'Li-ion',
    cellCount: 162,
    capacityAh: 220,
    nominalVoltage: 600,
    voltageLabel: '600V',
    energyKwh: 132.0,
    chargeOcpA: 400,
    dischargeOcpA: 900,
    defaultCurrentA: -180,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'rec',
    description: '600V commercial EV / SUV high-capacity battery pack',
  },
  {
    id: 'ev-800v-216s-nmc',
    label: '800V Performance EV (216S NMC)',
    category: 'ev',
    chemistry: 'Li-ion',
    cellCount: 216,
    capacityAh: 150,
    nominalVoltage: 800,
    voltageLabel: '800V',
    energyKwh: 120.0,
    chargeOcpA: 500,
    dischargeOcpA: 1000,
    defaultCurrentA: 250,
    protocol: 'Dual CAN / OBD-II',
    recommendedBrandId: 'orion',
    description: '800V ultra-fast charging performance EV architecture',
  },
  {
    id: 'ev-800v-208s-ss',
    label: '800V Solid-State EV (208S SS)',
    category: 'ev',
    chemistry: 'Solid-State',
    cellCount: 208,
    capacityAh: 200,
    nominalVoltage: 800,
    voltageLabel: '800V',
    energyKwh: 160.0,
    chargeOcpA: 600,
    dischargeOcpA: 1200,
    defaultCurrentA: 320,
    protocol: 'Wi-Fi / CAN',
    recommendedBrandId: 'batrium',
    description: 'Next-gen 800V 160kWh Solid-State long-range EV pack',
  },
  {
    id: 'ev-900v-240s-nmc',
    label: '900V Ultra-HV EV (240S NMC)',
    category: 'ev',
    chemistry: 'Li-ion',
    cellCount: 240,
    capacityAh: 150,
    nominalVoltage: 900,
    voltageLabel: '900V',
    energyKwh: 135.0,
    chargeOcpA: 500,
    dischargeOcpA: 1200,
    defaultCurrentA: -220,
    protocol: 'Wi-Fi / CAN',
    recommendedBrandId: 'batrium',
    description: '900V flagship hyper-EV / motorsport traction pack',
  },

  // 2. Solar ESS & Grid BESS Storage Packs (48V - 384V)
  {
    id: 'std-48v-16s-lfp',
    label: '48V 16S LiFePO4 (ESS 100Ah)',
    category: 'ess',
    chemistry: 'LiFePO4',
    cellCount: 16,
    capacityAh: 100,
    nominalVoltage: 51.2,
    voltageLabel: '51.2V',
    energyKwh: 5.12,
    chargeOcpA: 60,
    dischargeOcpA: 120,
    defaultCurrentA: 18.5,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'daly',
    description: 'Home ESS 48V 16S LiFePO4 5.12kWh rack battery',
  },
  {
    id: 'ess-48v-16s-280ah',
    label: '48V 16S Solar Rack (280Ah)',
    category: 'ess',
    chemistry: 'LiFePO4',
    cellCount: 16,
    capacityAh: 280,
    nominalVoltage: 51.2,
    voltageLabel: '51.2V',
    energyKwh: 14.34,
    chargeOcpA: 150,
    dischargeOcpA: 200,
    defaultCurrentA: 65,
    protocol: 'RS485',
    recommendedBrandId: 'seplos',
    description: 'Server-rack 14.3kWh LiFePO4 solar ESS with closed-loop inverter comms',
  },
  {
    id: 'ess-48v-16s-naion',
    label: '48V 16S Sodium-Ion ESS',
    category: 'ess',
    chemistry: 'Na-ion',
    cellCount: 16,
    capacityAh: 100,
    nominalVoltage: 48.0,
    voltageLabel: '48.0V',
    energyKwh: 4.8,
    chargeOcpA: 80,
    dischargeOcpA: 150,
    defaultCurrentA: 30,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'jk',
    description: 'Sub-zero cold-climate 48V Sodium-Ion solar storage bank',
  },
  {
    id: 'ess-200v-64s-hv-solar',
    label: '200V HV Commercial Solar (64S)',
    category: 'ess',
    chemistry: 'LiFePO4',
    cellCount: 64,
    capacityAh: 100,
    nominalVoltage: 204.8,
    voltageLabel: '204.8V',
    energyKwh: 20.48,
    chargeOcpA: 100,
    dischargeOcpA: 150,
    defaultCurrentA: 45,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'rec',
    description: 'Stackable HV hybrid inverter solar battery tower (20.5 kWh)',
  },
  {
    id: 'ess-384v-120s-bess',
    label: '384V Grid Container BESS (120S)',
    category: 'ess',
    chemistry: 'LiFePO4',
    cellCount: 120,
    capacityAh: 280,
    nominalVoltage: 384,
    voltageLabel: '384V',
    energyKwh: 107.5,
    chargeOcpA: 250,
    dischargeOcpA: 350,
    defaultCurrentA: 110,
    protocol: 'Wi-Fi / CAN',
    recommendedBrandId: 'batrium',
    description: 'Utility & commercial 384V rack string for microgrid BESS',
  },

  // 3. Light EV, E-Moto, Forklift & Marine / RV (12V - 144V)
  {
    id: 'std-12v-4s-lfp',
    label: '12V 4S LiFePO4 (RV / Marine)',
    category: 'light_ev',
    chemistry: 'LiFePO4',
    cellCount: 4,
    capacityAh: 100,
    nominalVoltage: 12.8,
    voltageLabel: '12.8V',
    energyKwh: 1.28,
    chargeOcpA: 60,
    dischargeOcpA: 120,
    defaultCurrentA: 18.5,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'jbd',
    description: 'RV / Marine / Camper 12V LiFePO4 drop-in battery',
  },
  {
    id: 'std-24v-8s-lfp',
    label: '24V 8S LiFePO4 (Marine / Cabin)',
    category: 'light_ev',
    chemistry: 'LiFePO4',
    cellCount: 8,
    capacityAh: 100,
    nominalVoltage: 25.6,
    voltageLabel: '25.6V',
    energyKwh: 2.56,
    chargeOcpA: 60,
    dischargeOcpA: 120,
    defaultCurrentA: 18.5,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'jk',
    description: 'Off-grid 24V trolling motor & cabin solar bank',
  },
  {
    id: 'std-24v-10s-lto',
    label: '24V 10S LTO (Extreme Cold)',
    category: 'light_ev',
    chemistry: 'LTO',
    cellCount: 10,
    capacityAh: 40,
    nominalVoltage: 24.0,
    voltageLabel: '24.0V',
    energyKwh: 0.96,
    chargeOcpA: 100,
    dischargeOcpA: 200,
    defaultCurrentA: 25,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'jk',
    description: 'Arctic-grade -30°C high C-rate LTO starter & audio bank',
  },
  {
    id: 'std-36v-10s-ebike',
    label: '36V 10S Li-ion E-Bike',
    category: 'light_ev',
    chemistry: 'Li-ion',
    cellCount: 10,
    capacityAh: 20,
    nominalVoltage: 36.0,
    voltageLabel: '36.0V',
    energyKwh: 0.72,
    chargeOcpA: 15,
    dischargeOcpA: 45,
    defaultCurrentA: -12,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'jbd',
    description: 'Commuter 36V 18650/21700 e-bike downtube pack',
  },
  {
    id: 'std-48v-14s-nmc',
    label: '52V 14S Li-ion NMC Scooter',
    category: 'light_ev',
    chemistry: 'Li-ion',
    cellCount: 14,
    capacityAh: 50,
    nominalVoltage: 51.8,
    voltageLabel: '51.8V',
    energyKwh: 2.59,
    chargeOcpA: 40,
    dischargeOcpA: 100,
    defaultCurrentA: -22,
    protocol: 'BLE 5.0',
    recommendedBrandId: 'ant',
    description: 'High-torque 52V e-scooter & cargo e-bike pack',
  },
  {
    id: 'lev-72v-20s-emoto',
    label: '72V 20S NMC E-Moto (400A)',
    category: 'light_ev',
    chemistry: 'Li-ion',
    cellCount: 20,
    capacityAh: 80,
    nominalVoltage: 74.0,
    voltageLabel: '74.0V',
    energyKwh: 5.92,
    chargeOcpA: 100,
    dischargeOcpA: 400,
    defaultCurrentA: -95,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'ant',
    description: 'High-discharge 72V electric motorcycle / Sur-Ron performance pack',
  },
  {
    id: 'std-72v-24s-lfp',
    label: '72V 24S LiFePO4 (Golf / Forklift)',
    category: 'light_ev',
    chemistry: 'LiFePO4',
    cellCount: 24,
    capacityAh: 150,
    nominalVoltage: 76.8,
    voltageLabel: '76.8V',
    energyKwh: 11.52,
    chargeOcpA: 80,
    dischargeOcpA: 250,
    defaultCurrentA: 35,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'daly',
    description: 'Golf cart, warehouse forklift & 3-wheeler 72V pack',
  },
  {
    id: 'lev-96v-28s-utv',
    label: '96V 28S NMC Utility EV / UTV',
    category: 'light_ev',
    chemistry: 'Li-ion',
    cellCount: 28,
    capacityAh: 120,
    nominalVoltage: 103.6,
    voltageLabel: '103.6V',
    energyKwh: 12.43,
    chargeOcpA: 120,
    dischargeOcpA: 500,
    defaultCurrentA: -120,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'ant',
    description: '96V off-road electric UTV, boat & light EV traction bank',
  },
  {
    id: 'lev-144v-40s-conv',
    label: '144V 40S NMC Classic EV Swap',
    category: 'light_ev',
    chemistry: 'Li-ion',
    cellCount: 40,
    capacityAh: 150,
    nominalVoltage: 148.0,
    voltageLabel: '148.0V',
    energyKwh: 22.2,
    chargeOcpA: 150,
    dischargeOcpA: 600,
    defaultCurrentA: -140,
    protocol: 'Dual CAN / OBD-II',
    recommendedBrandId: 'orion',
    description: '144V classic car EV conversion pack with Orion CAN control',
  },

  // 4. UAV / Drone & High-C Robotics Packs (22V - 44V)
  {
    id: 'uav-6s-lipo',
    label: '22.2V 6S LiPo Heavy-Lift UAV',
    category: 'uav',
    chemistry: 'LiPo',
    cellCount: 6,
    capacityAh: 22,
    nominalVoltage: 22.2,
    voltageLabel: '22.2V',
    energyKwh: 0.49,
    chargeOcpA: 45,
    dischargeOcpA: 180,
    defaultCurrentA: -65,
    protocol: 'UART',
    recommendedBrandId: 'jbd',
    description: 'Smart 6S high-C LiPo flight pack for cinema & survey drones',
  },
  {
    id: 'uav-12s-lipo',
    label: '44.4V 12S LiPo Agri-Drone / Robot',
    category: 'uav',
    chemistry: 'LiPo',
    cellCount: 12,
    capacityAh: 30,
    nominalVoltage: 44.4,
    voltageLabel: '44.4V',
    energyKwh: 1.33,
    chargeOcpA: 60,
    dischargeOcpA: 240,
    defaultCurrentA: -90,
    protocol: 'CAN 2.0B',
    recommendedBrandId: 'ant',
    description: '12S 44.4V UAVCAN smart battery for agricultural UAVs & AMR robots',
  },
];

/**
 * Validates BMS parameters submitted by user.
 */
export function validateBMSParams(params: Partial<BMSParameters>): { valid: boolean; errors: Record<string, string> } {
  const errors: Record<string, string> = {};

  if (params.cellCount !== undefined && (params.cellCount < 3 || params.cellCount > 260)) {
    errors.cellCount = 'Cell count must be between 3 and 260 cells (supports up to 900V+ EV packs)';
  }

  if (params.totalCapacityAh !== undefined && (params.totalCapacityAh < 1 || params.totalCapacityAh > 3000)) {
    errors.totalCapacityAh = 'Capacity must be between 1Ah and 3000Ah';
  }

  if (params.cellOverVoltageProtect !== undefined && params.cellOverVoltageRelease !== undefined) {
    if (params.cellOverVoltageProtect <= params.cellOverVoltageRelease) {
      errors.cellOverVoltageProtect = 'Over-voltage protection must be strictly higher than release voltage';
    }
  }

  if (params.cellUnderVoltageProtect !== undefined && params.cellUnderVoltageRelease !== undefined) {
    if (params.cellUnderVoltageProtect >= params.cellUnderVoltageRelease) {
      errors.cellUnderVoltageProtect = 'Under-voltage protection must be strictly lower than release voltage';
    }
  }

  if (
    params.chargeOverCurrentProtect !== undefined &&
    (params.chargeOverCurrentProtect <= 0 || params.chargeOverCurrentProtect > 1500)
  ) {
    errors.chargeOverCurrentProtect = 'Charge overcurrent limit must be between 1 A and 1500 A';
  }

  if (
    params.dischargeOverCurrentProtect !== undefined &&
    (params.dischargeOverCurrentProtect <= 0 || params.dischargeOverCurrentProtect > 2500)
  ) {
    errors.dischargeOverCurrentProtect = 'Discharge overcurrent limit must be between 1 A and 2500 A';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

/**
 * Default Universal BMS presets for all chemistries (LiFePO4, Li-ion, LTO, Na-ion, LiPo, Solid-State)
 * and pack scales from 12V storage/UAVs up to 900V+ EV car packs.
 */
export function getPresetParameters(
  chemistry: BatteryChemistry,
  cellCount: number,
  overrides?: Partial<Pick<BMSParameters, 'totalCapacityAh' | 'chargeOverCurrentProtect' | 'dischargeOverCurrentProtect'>>
): BMSParameters {
  const isHvEv = cellCount >= 80;
  const isUltraHv = cellCount >= 180;

  if (chemistry === 'LiFePO4') {
    return {
      chemistry: 'LiFePO4',
      cellCount,
      totalCapacityAh: overrides?.totalCapacityAh ?? (isHvEv ? 200 : 100),
      cellOverVoltageProtect: 3.65,
      cellOverVoltageRelease: 3.55,
      cellUnderVoltageProtect: 2.50,
      cellUnderVoltageRelease: 2.70,
      packOverVoltageProtect: Number((3.65 * cellCount).toFixed(2)),
      packUnderVoltageProtect: Number((2.50 * cellCount).toFixed(2)),
      chargeOverCurrentProtect: overrides?.chargeOverCurrentProtect ?? (isUltraHv ? 400 : isHvEv ? 300 : 60),
      dischargeOverCurrentProtect: overrides?.dischargeOverCurrentProtect ?? (isUltraHv ? 900 : isHvEv ? 650 : 120),
      balanceStartVoltage: 3.40,
      balanceDeltaThreshold: 0.015,
      chargeHighTempProtect: 55,
      chargeHighTempRelease: 50,
      dischargeHighTempProtect: 65,
      dischargeHighTempRelease: 60,
      chargeLowTempProtect: 0,
      chargeLowTempRelease: 5,
      dischargeLowTempProtect: -20,
      mosHighTempProtect: 85,
      sleepDelaySec: 3600,
    };
  }

  if (chemistry === 'Li-ion') {
    return {
      chemistry: 'Li-ion',
      cellCount,
      totalCapacityAh: overrides?.totalCapacityAh ?? (isUltraHv ? 150 : isHvEv ? 200 : 50),
      cellOverVoltageProtect: 4.25,
      cellOverVoltageRelease: 4.15,
      cellUnderVoltageProtect: 2.80,
      cellUnderVoltageRelease: 3.00,
      packOverVoltageProtect: Number((4.25 * cellCount).toFixed(2)),
      packUnderVoltageProtect: Number((2.80 * cellCount).toFixed(2)),
      chargeOverCurrentProtect: overrides?.chargeOverCurrentProtect ?? (isUltraHv ? 500 : isHvEv ? 350 : 40),
      dischargeOverCurrentProtect: overrides?.dischargeOverCurrentProtect ?? (isUltraHv ? 1000 : isHvEv ? 750 : 80),
      balanceStartVoltage: 4.10,
      balanceDeltaThreshold: 0.020,
      chargeHighTempProtect: 50,
      chargeHighTempRelease: 45,
      dischargeHighTempProtect: 60,
      dischargeHighTempRelease: 55,
      chargeLowTempProtect: 0,
      chargeLowTempRelease: 5,
      dischargeLowTempProtect: -20,
      mosHighTempProtect: 85,
      sleepDelaySec: 3600,
    };
  }

  if (chemistry === 'Na-ion') {
    return {
      chemistry: 'Na-ion',
      cellCount,
      totalCapacityAh: overrides?.totalCapacityAh ?? (isHvEv ? 160 : 100),
      cellOverVoltageProtect: 3.95,
      cellOverVoltageRelease: 3.85,
      cellUnderVoltageProtect: 1.80,
      cellUnderVoltageRelease: 2.00,
      packOverVoltageProtect: Number((3.95 * cellCount).toFixed(2)),
      packUnderVoltageProtect: Number((1.80 * cellCount).toFixed(2)),
      chargeOverCurrentProtect: overrides?.chargeOverCurrentProtect ?? (isHvEv ? 300 : 80),
      dischargeOverCurrentProtect: overrides?.dischargeOverCurrentProtect ?? (isHvEv ? 600 : 150),
      balanceStartVoltage: 3.60,
      balanceDeltaThreshold: 0.020,
      chargeHighTempProtect: 55,
      chargeHighTempRelease: 50,
      dischargeHighTempProtect: 65,
      dischargeHighTempRelease: 60,
      chargeLowTempProtect: -20,
      chargeLowTempRelease: -15,
      dischargeLowTempProtect: -35,
      mosHighTempProtect: 85,
      sleepDelaySec: 3600,
    };
  }

  if (chemistry === 'LiPo') {
    return {
      chemistry: 'LiPo',
      cellCount,
      totalCapacityAh: overrides?.totalCapacityAh ?? 22,
      cellOverVoltageProtect: 4.20,
      cellOverVoltageRelease: 4.12,
      cellUnderVoltageProtect: 3.00,
      cellUnderVoltageRelease: 3.20,
      packOverVoltageProtect: Number((4.20 * cellCount).toFixed(2)),
      packUnderVoltageProtect: Number((3.00 * cellCount).toFixed(2)),
      chargeOverCurrentProtect: overrides?.chargeOverCurrentProtect ?? 50,
      dischargeOverCurrentProtect: overrides?.dischargeOverCurrentProtect ?? 200,
      balanceStartVoltage: 4.05,
      balanceDeltaThreshold: 0.015,
      chargeHighTempProtect: 45,
      chargeHighTempRelease: 40,
      dischargeHighTempProtect: 60,
      dischargeHighTempRelease: 55,
      chargeLowTempProtect: 5,
      chargeLowTempRelease: 10,
      dischargeLowTempProtect: -10,
      mosHighTempProtect: 85,
      sleepDelaySec: 1800,
    };
  }

  if (chemistry === 'Solid-State') {
    return {
      chemistry: 'Solid-State',
      cellCount,
      totalCapacityAh: overrides?.totalCapacityAh ?? (isHvEv ? 200 : 100),
      cellOverVoltageProtect: 4.35,
      cellOverVoltageRelease: 4.25,
      cellUnderVoltageProtect: 2.90,
      cellUnderVoltageRelease: 3.10,
      packOverVoltageProtect: Number((4.35 * cellCount).toFixed(2)),
      packUnderVoltageProtect: Number((2.90 * cellCount).toFixed(2)),
      chargeOverCurrentProtect: overrides?.chargeOverCurrentProtect ?? (isUltraHv ? 600 : isHvEv ? 450 : 120),
      dischargeOverCurrentProtect: overrides?.dischargeOverCurrentProtect ?? (isUltraHv ? 1200 : isHvEv ? 900 : 250),
      balanceStartVoltage: 4.15,
      balanceDeltaThreshold: 0.015,
      chargeHighTempProtect: 65,
      chargeHighTempRelease: 60,
      dischargeHighTempProtect: 75,
      dischargeHighTempRelease: 70,
      chargeLowTempProtect: -15,
      chargeLowTempRelease: -10,
      dischargeLowTempProtect: -30,
      mosHighTempProtect: 95,
      sleepDelaySec: 3600,
    };
  }

  // LTO
  return {
    chemistry: 'LTO',
    cellCount,
    totalCapacityAh: overrides?.totalCapacityAh ?? (isHvEv ? 120 : 40),
    cellOverVoltageProtect: 2.80,
    cellOverVoltageRelease: 2.70,
    cellUnderVoltageProtect: 1.60,
    cellUnderVoltageRelease: 1.80,
    packOverVoltageProtect: Number((2.80 * cellCount).toFixed(2)),
    packUnderVoltageProtect: Number((1.60 * cellCount).toFixed(2)),
    chargeOverCurrentProtect: overrides?.chargeOverCurrentProtect ?? (isHvEv ? 400 : 100),
    dischargeOverCurrentProtect: overrides?.dischargeOverCurrentProtect ?? (isHvEv ? 800 : 200),
    balanceStartVoltage: 2.65,
    balanceDeltaThreshold: 0.015,
    chargeHighTempProtect: 60,
    chargeHighTempRelease: 55,
    dischargeHighTempProtect: 70,
    dischargeHighTempRelease: 65,
    chargeLowTempProtect: -30,
    chargeLowTempRelease: -25,
    dischargeLowTempProtect: -40,
    mosHighTempProtect: 85,
    sleepDelaySec: 3600,
  };
}

/**
 * Calculates SOC based on open-circuit voltage or cell average for LiFePO4
 */
export function estimateLiFePO4Soc(avgCellV: number): number {
  if (avgCellV >= 3.45) return 100;
  if (avgCellV >= 3.40) return 99;
  if (avgCellV >= 3.35) return 90;
  if (avgCellV >= 3.33) return 80;
  if (avgCellV >= 3.32) return 70;
  if (avgCellV >= 3.31) return 60;
  if (avgCellV >= 3.29) return 50;
  if (avgCellV >= 3.28) return 40;
  if (avgCellV >= 3.26) return 30;
  if (avgCellV >= 3.23) return 20;
  if (avgCellV >= 3.20) return 15;
  if (avgCellV >= 3.10) return 10;
  if (avgCellV >= 3.00) return 5;
  if (avgCellV >= 2.80) return 2;
  return 0;
}
