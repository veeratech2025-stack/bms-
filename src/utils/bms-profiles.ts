import { BMSBrandId, BatteryChemistry, DeviceInfo } from '../types/bms';

export interface BMSBrandProfile {
  id: BMSBrandId;
  badgeText: string;
  shortName: string;
  fullName: string;
  tagline: string;
  accentBg: string;
  accentBorder: string;
  accentText: string;
  topology: DeviceInfo['topology'];
  switchArchitecture: DeviceInfo['switchArchitecture'];
  balancingSpec: string;
  defaultProtocol: DeviceInfo['protocol'];
  supportedProtocols: DeviceInfo['protocol'][];
  minCells: number;
  maxCells: number;
  maxCurrentA: number;
  hardwareVersion: string;
  softwareVersion: string;
  modelPrefix: string;
  serialPrefix: string;
  recommendedCategory: 'ev' | 'ess' | 'light_ev' | 'uav';
  highlights: string;
}

export const BMS_BRANDS: BMSBrandProfile[] = [
  {
    id: 'daly',
    badgeText: 'DALY',
    shortName: 'Daly BMS',
    fullName: 'Daly Smart BMS',
    tagline: 'Waterproof Centralized MOSFET & HV CAN BMS',
    accentBg: 'bg-red-600',
    accentBorder: 'border-red-500/40',
    accentText: 'text-red-400',
    topology: 'Centralized',
    switchArchitecture: 'MOSFET',
    balancingSpec: 'Passive 35mA / 1A Active',
    defaultProtocol: 'BLE 5.0',
    supportedProtocols: ['BLE 5.0', 'UART', 'RS485', 'CAN 2.0B'],
    minCells: 3,
    maxCells: 240,
    maxCurrentA: 1000,
    hardwareVersion: 'DL-HW-V3.2',
    softwareVersion: 'DL-SW-V4.2.1',
    modelPrefix: 'DALY-SMART',
    serialPrefix: 'DL2025',
    recommendedCategory: 'ess',
    highlights: 'Popular all-rounder for 12V–72V LiFePO4, solar storage, and HV EV packs',
  },
  {
    id: 'jk',
    badgeText: 'JK',
    shortName: 'JK BMS',
    fullName: 'Jikong (JK) Active Balance BMS',
    tagline: 'High-Current 2A–10A Supercapacitor Active Equalizer',
    accentBg: 'bg-blue-600',
    accentBorder: 'border-blue-500/40',
    accentText: 'text-blue-400',
    topology: 'Centralized',
    switchArchitecture: 'MOSFET',
    balancingSpec: '2.0A Active Supercap',
    defaultProtocol: 'BLE 5.0',
    supportedProtocols: ['BLE 5.0', 'RS485', 'CAN 2.0B'],
    minCells: 4,
    maxCells: 24,
    maxCurrentA: 600,
    hardwareVersion: 'JK-PB2A-V15',
    softwareVersion: 'JK-FW-V15.30',
    modelPrefix: 'JK-B2A24S',
    serialPrefix: 'JK2025',
    recommendedCategory: 'ess',
    highlights: 'Industry-leading 2A active balancing for DIY solar ESS, RV & inverter stacks',
  },
  {
    id: 'jbd',
    badgeText: 'JBD',
    shortName: 'JBD / Overkill',
    fullName: 'Jiabaida (JBD / Xiaoxiang) BMS',
    tagline: 'Open-Protocol Smart BLE/UART Protection BMS',
    accentBg: 'bg-emerald-600',
    accentBorder: 'border-emerald-500/40',
    accentText: 'text-emerald-400',
    topology: 'Centralized',
    switchArchitecture: 'MOSFET',
    balancingSpec: 'Passive 60mA Smart',
    defaultProtocol: 'BLE 5.0',
    supportedProtocols: ['BLE 5.0', 'UART', 'RS485'],
    minCells: 3,
    maxCells: 32,
    maxCurrentA: 300,
    hardwareVersion: 'JBD-SP-V2.8',
    softwareVersion: 'JBD-XX-V3.4',
    modelPrefix: 'JBD-SP24S',
    serialPrefix: 'JB2025',
    recommendedCategory: 'light_ev',
    highlights: 'Ultra-reliable BLE/UART telemetry favored for RV, marine, e-bikes & UAVs',
  },
  {
    id: 'ant',
    badgeText: 'ANT',
    shortName: 'ANT BMS',
    fullName: 'ANT High-Power EV BMS',
    tagline: 'High-Ampere E-Moto, Scooter & EV Conversion BMS',
    accentBg: 'bg-orange-600',
    accentBorder: 'border-orange-500/40',
    accentText: 'text-orange-400',
    topology: 'Centralized',
    switchArchitecture: 'MOSFET',
    balancingSpec: '100mA Passive / 1A Active',
    defaultProtocol: 'CAN 2.0B',
    supportedProtocols: ['BLE 5.0', 'CAN 2.0B', 'RS485'],
    minCells: 7,
    maxCells: 60,
    maxCurrentA: 1000,
    hardwareVersion: 'ANT-HV-V5.0',
    softwareVersion: 'ANT-SW-V6.1.4',
    modelPrefix: 'ANT-32S420A',
    serialPrefix: 'AN2025',
    recommendedCategory: 'light_ev',
    highlights: 'Heavy-duty MOSFET array built for 72V–144V e-motorcycles, UTVs & high-C pulls',
  },
  {
    id: 'orion',
    badgeText: 'ORION',
    shortName: 'Orion BMS 2',
    fullName: 'Orion BMS 2 (Automotive HV)',
    tagline: 'OEM-Grade Dual-CAN HV EV Contactor & J1939 BMS',
    accentBg: 'bg-amber-600',
    accentBorder: 'border-amber-500/40',
    accentText: 'text-amber-300',
    topology: 'Master-Slave Modular',
    switchArchitecture: 'HV Contactor',
    balancingSpec: '200mA Precision Thermal',
    defaultProtocol: 'Dual CAN / OBD-II',
    supportedProtocols: ['Dual CAN / OBD-II', 'CAN 2.0B'],
    minCells: 12,
    maxCells: 260,
    maxCurrentA: 2500,
    hardwareVersion: 'ORION2-HV-R4',
    softwareVersion: 'ORION2-FW-V1.9.8',
    modelPrefix: 'ORION-BMS2',
    serialPrefix: 'OR2025',
    recommendedCategory: 'ev',
    highlights: 'Automotive-grade 300V–900V EV traction BMS with Dual CAN, OBD-II & HV contactors',
  },
  {
    id: 'rec',
    badgeText: 'REC',
    shortName: 'REC Q-BMS',
    fullName: 'REC Active Q-BMS (Master-Slave)',
    tagline: 'Precision Marine, Victron ESS & EV Master-Slave BMS',
    accentBg: 'bg-cyan-600',
    accentBorder: 'border-cyan-500/40',
    accentText: 'text-cyan-300',
    topology: 'Master-Slave Modular',
    switchArchitecture: 'HV Contactor',
    balancingSpec: '1.2A Active Inductive',
    defaultProtocol: 'CAN 2.0B',
    supportedProtocols: ['CAN 2.0B', 'RS485'],
    minCells: 4,
    maxCells: 240,
    maxCurrentA: 1200,
    hardwareVersion: 'REC-Q-HW3.6',
    softwareVersion: 'REC-SW-V2.7.5',
    modelPrefix: 'REC-QBMS',
    serialPrefix: 'RC2025',
    recommendedCategory: 'ess',
    highlights: 'Native Victron/SMA CAN integration with master-slave scalability up to 900V',
  },
  {
    id: 'seplos',
    badgeText: 'SEPLOS',
    shortName: 'Seplos / PACE',
    fullName: 'Seplos Smart ESS Rack BMS',
    tagline: '16S–64S Hybrid Inverter Closed-Loop CAN/RS485 BMS',
    accentBg: 'bg-indigo-600',
    accentBorder: 'border-indigo-500/40',
    accentText: 'text-indigo-300',
    topology: 'Centralized',
    switchArchitecture: 'MOSFET',
    balancingSpec: '2.0A Active + Passive',
    defaultProtocol: 'RS485',
    supportedProtocols: ['RS485', 'CAN 2.0B', 'BLE 5.0'],
    minCells: 8,
    maxCells: 120,
    maxCurrentA: 400,
    hardwareVersion: 'SEP-10E-V3.0',
    softwareVersion: 'SEP-V3.0-16S',
    modelPrefix: 'SEPLOS-V3',
    serialPrefix: 'SP2025',
    recommendedCategory: 'ess',
    highlights: 'Closed-loop Pylontech/Deye/Growatt/Sol-Ark inverter comms for home & commercial ESS',
  },
  {
    id: 'batrium',
    badgeText: 'BATR',
    shortName: 'Batrium',
    fullName: 'Batrium WatchMon Core (Distributed)',
    tagline: 'Distributed CellMon Grid BESS & Ultra-HV EV BMS',
    accentBg: 'bg-purple-600',
    accentBorder: 'border-purple-500/40',
    accentText: 'text-purple-300',
    topology: 'Distributed CellMon',
    switchArchitecture: 'HV Contactor',
    balancingSpec: '2.5A Per-Cell Shunt',
    defaultProtocol: 'Wi-Fi / CAN',
    supportedProtocols: ['Wi-Fi / CAN', 'CAN 2.0B'],
    minCells: 4,
    maxCells: 260,
    maxCurrentA: 2500,
    hardwareVersion: 'WM-CORE-V2',
    softwareVersion: 'WM-FW-V2.18.4',
    modelPrefix: 'BATRIUM-WM',
    serialPrefix: 'BT2025',
    recommendedCategory: 'ev',
    highlights: 'Per-cell distributed CellMon architecture for 384V–900V grid BESS & custom EV builds',
  },
];

export const ALL_CHEMISTRIES: Array<{
  id: BatteryChemistry;
  label: string;
  nominalCellV: number;
  voltageRange: string;
  summary: string;
}> = [
  {
    id: 'LiFePO4',
    label: 'LiFePO4 (LFP)',
    nominalCellV: 3.2,
    voltageRange: '2.50V – 3.65V',
    summary: 'Safe, long-cycle 3.2V chemistry for Solar ESS, RV & LFP EVs',
  },
  {
    id: 'Li-ion',
    label: 'Li-ion (NMC / NCA)',
    nominalCellV: 3.7,
    voltageRange: '2.80V – 4.25V',
    summary: 'High energy density 3.7V standard for 400V–900V EV cars & e-motos',
  },
  {
    id: 'LTO',
    label: 'LTO (Lithium Titanate)',
    nominalCellV: 2.4,
    voltageRange: '1.60V – 2.80V',
    summary: 'Extreme cold (-30°C charge), 15,000+ cycles & ultra-high C-rate',
  },
  {
    id: 'Na-ion',
    label: 'Na-ion (Sodium-Ion)',
    nominalCellV: 3.0,
    voltageRange: '1.80V – 3.95V',
    summary: 'Wide voltage window, zero-volt safe & sub-zero cold-weather ESS',
  },
  {
    id: 'LiPo',
    label: 'LiPo (High-C Polymer)',
    nominalCellV: 3.7,
    voltageRange: '3.00V – 4.20V',
    summary: 'Lightweight high-discharge polymer cells for UAV drones & robotics',
  },
  {
    id: 'Solid-State',
    label: 'Solid-State (Next-Gen EV)',
    nominalCellV: 3.85,
    voltageRange: '2.90V – 4.35V',
    summary: 'Ultra-high energy density & thermal stability for 800V+ flagship EVs',
  },
];

export function getBrandProfile(brandId: BMSBrandId): BMSBrandProfile {
  return BMS_BRANDS.find((b) => b.id === brandId) || BMS_BRANDS[0];
}

export function buildDeviceInfoForBrand(
  brandId: BMSBrandId,
  opts: {
    chemistry: BatteryChemistry;
    cellCount: number;
    capacityAh: number;
    voltage: number;
    dischargeOcpA: number;
    protocol?: DeviceInfo['protocol'];
  }
): DeviceInfo {
  const brand = getBrandProfile(brandId);
  const isHvEv = opts.cellCount >= 80;
  const roundedV = Math.round(opts.voltage);
  const protocol =
    opts.protocol ??
    (isHvEv
      ? brand.defaultProtocol === 'BLE 5.0'
        ? 'CAN 2.0B'
        : brand.defaultProtocol
      : brand.defaultProtocol);

  const name = isHvEv
    ? `${brand.badgeText}-HV-${roundedV}V-${opts.cellCount}S`
    : `${brand.badgeText}-BMS-${roundedV}V${opts.capacityAh}Ah-${opts.cellCount}S`;

  const model = isHvEv
    ? `${brand.modelPrefix}-HV-${opts.chemistry}-${opts.cellCount}S${opts.dischargeOcpA}A`
    : `${brand.modelPrefix}-${opts.chemistry}-${opts.cellCount}S${opts.dischargeOcpA}A`;

  return {
    brandId: brand.id,
    brandName: brand.fullName,
    name,
    model,
    serialNumber: `${brand.serialPrefix}-${String(opts.cellCount).padStart(3, '0')}${String(roundedV).slice(-3)}`,
    hardwareVersion: brand.hardwareVersion,
    softwareVersion: brand.softwareVersion,
    protocol,
    topology: brand.topology,
    switchArchitecture: isHvEv && brand.switchArchitecture === 'HV Contactor' ? 'HV Contactor' : brand.switchArchitecture,
    balancingSpec: brand.balancingSpec,
    rssi: protocol.includes('CAN') ? -54 : -58,
    productionDate: '2025-03-15',
  };
}
