export type BatteryChemistry =
  | 'LiFePO4'
  | 'Li-ion'
  | 'LTO'
  | 'Na-ion'
  | 'LiPo'
  | 'Solid-State';

export type BMSBrandId =
  | 'daly'
  | 'jk'
  | 'jbd'
  | 'ant'
  | 'orion'
  | 'rec'
  | 'seplos'
  | 'batrium';

export interface ProtectionAlarm {
  id: string;
  code: string;
  title: string;
  severity: 'critical' | 'warning' | 'info';
  timestamp: string;
  description: string;
  triggerValue?: string;
  thresholdValue?: string;
}

export interface BMSParameters {
  chemistry: BatteryChemistry;
  cellCount: number;
  totalCapacityAh: number;
  // Voltage thresholds (per cell in Volts)
  cellOverVoltageProtect: number; // e.g. 3.65V for LiFePO4
  cellOverVoltageRelease: number; // e.g. 3.55V
  cellUnderVoltageProtect: number; // e.g. 2.50V
  cellUnderVoltageRelease: number; // e.g. 2.70V
  // Pack thresholds
  packOverVoltageProtect: number; // e.g. 58.4V
  packUnderVoltageProtect: number; // e.g. 40.0V
  // Current thresholds (Amperes)
  chargeOverCurrentProtect: number; // e.g. 60A
  dischargeOverCurrentProtect: number; // e.g. 120A
  // Balancing
  balanceStartVoltage: number; // e.g. 3.40V
  balanceDeltaThreshold: number; // e.g. 0.015V (15mV)
  // Temperatures (Celsius)
  chargeHighTempProtect: number; // e.g. 55°C
  chargeHighTempRelease: number; // e.g. 50°C
  dischargeHighTempProtect: number; // e.g. 65°C
  dischargeHighTempRelease: number; // e.g. 60°C
  chargeLowTempProtect: number; // e.g. 0°C (LiFePO4 cannot charge below freezing!)
  chargeLowTempRelease: number; // e.g. 5°C
  dischargeLowTempProtect: number; // e.g. -20°C
  mosHighTempProtect: number; // e.g. 85°C
  // Delay & timer
  sleepDelaySec: number;
}

export interface DeviceInfo {
  brandId: BMSBrandId;
  brandName: string;
  name: string;
  model: string;
  serialNumber: string;
  hardwareVersion: string;
  softwareVersion: string;
  protocol:
    | 'BLE 5.0'
    | 'UART'
    | 'RS485'
    | 'CAN 2.0B'
    | 'Dual CAN / OBD-II'
    | 'Wi-Fi / CAN'
    | 'USB-UART'
    | 'USB-RS485'
    | 'USB-CAN';
  topology: 'Centralized' | 'Master-Slave Modular' | 'Distributed CellMon';
  switchArchitecture: 'MOSFET' | 'HV Contactor';
  balancingSpec: string;
  rssi: number;
  productionDate: string;
}

export interface TelemetryPoint {
  time: string;
  timestamp: number;
  voltage: number;
  current: number;
  soc: number;
  power: number;
  deltaMv: number;
  maxTemp: number;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  type: 'info' | 'warning' | 'alarm' | 'switch';
  message: string;
}

export interface BatteryState {
  soc: number; // 0 - 100%
  soh: number; // 0 - 100%
  voltage: number; // V
  current: number; // A (+ for charging, - for discharging)
  power: number; // W
  remainingCapacityAh: number; // Ah
  cycles: number;
  cellVoltages: number[]; // e.g. [3.328, 3.325, ...]
  cellResistances: number[]; // internal resistance in mΩ
  temperatures: {
    t1Mos: number;
    t2Battery1: number;
    t3Battery2: number;
    t4Ambient: number;
  };
  balancingCells: boolean[]; // true if currently active balancing
  chargeMosOn: boolean;
  dischargeMosOn: boolean;
  balanceMosOn: boolean;
  heatingMosOn: boolean;
  buzzerEnabled: boolean;
  connectionStatus: 'connected' | 'connecting' | 'disconnected';
  deviceInfo: DeviceInfo;
  activeAlarms: ProtectionAlarm[];
}
