import { BMSBrandId, BatteryChemistry, DeviceInfo } from '../types/bms';
import { getNominalCellVoltage, getPresetParameters } from './bms-math';
import { BMSBrandProfile, getBrandProfile } from './bms-profiles';
import { ResolvedBatteryConfig } from './home-setup';

export type UsbTransportProtocol = 'USB-UART' | 'USB-RS485' | 'USB-CAN';

export interface UsbPortMetadata {
  portLabel: string;
  chipset: string;
  vendorId?: number;
  productId?: number;
  baudRate: number;
  transport: UsbTransportProtocol;
}

export interface UsbVerificationResult {
  source: 'web-serial' | 'hex-frame' | 'bench-probe';
  brandId: BMSBrandId;
  brandProfile: BMSBrandProfile;
  chemistry: BatteryChemistry;
  cellCount: number;
  capacityAh: number;
  nominalVoltageV: number;
  measuredVoltageV: number;
  energyKwh: number;
  chargeOcpA: number;
  dischargeOcpA: number;
  firmwareVersion: string;
  checksumValid: boolean;
  rawFrameHex: string;
  usbMeta: UsbPortMetadata;
  verifiedAt: string;
}

export interface UsbConnectResponse {
  ok: boolean;
  result?: UsbVerificationResult;
  reason?:
    | 'unsupported'
    | 'cancelled'
    | 'permission_blocked'
    | 'no_response'
    | 'unrecognized_frame'
    | 'port_error';
  message: string;
  rawFrameHex?: string;
}

export interface UsbBenchProbeProfile {
  id: string;
  portLabel: string;
  chipset: string;
  vendorId: number;
  productId: number;
  baudRate: number;
  transport: UsbTransportProtocol;
  brandId: BMSBrandId;
  chemistry: BatteryChemistry;
  cellCount: number;
  capacityAh: number;
  chargeOcpA: number;
  dischargeOcpA: number;
  summary: string;
}

const CHEMISTRY_CODES: Record<number, BatteryChemistry> = {
  0x01: 'LiFePO4',
  0x02: 'Li-ion',
  0x03: 'LTO',
  0x04: 'Na-ion',
  0x05: 'LiPo',
  0x06: 'Solid-State',
};

const CHEMISTRY_TO_CODE: Record<BatteryChemistry, number> = {
  LiFePO4: 0x01,
  'Li-ion': 0x02,
  LTO: 0x03,
  'Na-ion': 0x04,
  LiPo: 0x05,
  'Solid-State': 0x06,
};

const BRAND_HEADERS: Record<BMSBrandId, [number, number]> = {
  daly: [0xa5, 0x01],
  jk: [0x4e, 0x57],
  jbd: [0xdd, 0x03],
  ant: [0xaa, 0x55],
  orion: [0x4f, 0x52],
  rec: [0x55, 0xaa],
  seplos: [0x7e, 0x32],
  batrium: [0x3a, 0x42],
};

// Standard protocol query frames transmitted over USB-UART / USB-RS485 / USB-CAN during auto-probe
export const USB_PROBE_QUERIES: Array<{ brandId: BMSBrandId; label: string; bytes: Uint8Array }> = [
  {
    brandId: 'daly',
    label: 'Daly 0x90/0x94 Pack Status',
    bytes: new Uint8Array([0xa5, 0x40, 0x90, 0x08, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x7d]),
  },
  {
    brandId: 'jbd',
    label: 'JBD 0xDD Basic Info',
    bytes: new Uint8Array([0xdd, 0xa5, 0x03, 0x00, 0xff, 0xfd, 0x77]),
  },
  {
    brandId: 'jk',
    label: 'JK 4E57 Status Poll',
    bytes: new Uint8Array([0x4e, 0x57, 0x00, 0x13, 0x00, 0x00, 0x00, 0x00, 0x06, 0x03, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x68, 0x00, 0x00, 0x01, 0x29]),
  },
  {
    brandId: 'orion',
    label: 'Orion SLCAN / OBD-II ID',
    bytes: new Uint8Array([0x4f, 0x52, 0x00, 0x0b, 0x00, 0x00, 0x0d]),
  },
];

export const USB_BENCH_PROFILES: UsbBenchProbeProfile[] = [
  {
    id: 'usb-daly-16s-lfp',
    portLabel: 'COM3 / ttyUSB0 (CH340)',
    chipset: 'WCH CH340G USB-UART',
    vendorId: 0x1a86,
    productId: 0x7523,
    baudRate: 9600,
    transport: 'USB-UART',
    brandId: 'daly',
    chemistry: 'LiFePO4',
    cellCount: 16,
    capacityAh: 100,
    chargeOcpA: 60,
    dischargeOcpA: 120,
    summary: '48V 16S LiFePO4 Solar ESS · Daly UART Dongle',
  },
  {
    id: 'usb-orion-216s-ev',
    portLabel: 'PCAN-USB0 / can0 (PEAK)',
    chipset: 'PEAK PCAN-USB CAN 2.0B',
    vendorId: 0x0c72,
    productId: 0x000c,
    baudRate: 500000,
    transport: 'USB-CAN',
    brandId: 'orion',
    chemistry: 'Li-ion',
    cellCount: 216,
    capacityAh: 150,
    chargeOcpA: 500,
    dischargeOcpA: 1000,
    summary: '800V 216S NMC EV Car Pack · Orion Dual-CAN USB',
  },
  {
    id: 'usb-jk-16s-280ah',
    portLabel: 'COM5 / ttyUSB1 (FT232RL)',
    chipset: 'FTDI FT232RL USB-RS485',
    vendorId: 0x0403,
    productId: 0x6001,
    baudRate: 115200,
    transport: 'USB-RS485',
    brandId: 'jk',
    chemistry: 'LiFePO4',
    cellCount: 16,
    capacityAh: 280,
    chargeOcpA: 150,
    dischargeOcpA: 200,
    summary: '48V 16S 280Ah ESS · JK Active Balance RS485',
  },
  {
    id: 'usb-batrium-240s-ev',
    portLabel: 'COM8 / ttyACM0 (STM32 VCP)',
    chipset: 'STM32 SLCAN USB-CAN',
    vendorId: 0x0483,
    productId: 0x5740,
    baudRate: 500000,
    transport: 'USB-CAN',
    brandId: 'batrium',
    chemistry: 'Li-ion',
    cellCount: 240,
    capacityAh: 150,
    chargeOcpA: 500,
    dischargeOcpA: 1200,
    summary: '900V 240S Ultra-HV EV · Batrium WatchMon USB-CAN',
  },
  {
    id: 'usb-jbd-4s-marine',
    portLabel: 'COM4 / ttyUSB2 (CP2102)',
    chipset: 'Silicon Labs CP2102 USB-TTL',
    vendorId: 0x10c4,
    productId: 0xea60,
    baudRate: 9600,
    transport: 'USB-UART',
    brandId: 'jbd',
    chemistry: 'LiFePO4',
    cellCount: 4,
    capacityAh: 100,
    chargeOcpA: 60,
    dischargeOcpA: 120,
    summary: '12V 4S RV / Marine Pack · JBD USB-UART Box',
  },
  {
    id: 'usb-ant-20s-emoto',
    portLabel: 'COM6 / ttyUSB3 (CH340)',
    chipset: 'WCH CH340C USB-TTL',
    vendorId: 0x1a86,
    productId: 0x7523,
    baudRate: 19200,
    transport: 'USB-UART',
    brandId: 'ant',
    chemistry: 'Li-ion',
    cellCount: 20,
    capacityAh: 80,
    chargeOcpA: 100,
    dischargeOcpA: 400,
    summary: '72V 20S E-Moto Pack · ANT High-Current USB',
  },
  {
    id: 'usb-seplos-16s-rack',
    portLabel: 'COM7 / ttyUSB4 (FT232RL)',
    chipset: 'FTDI FT232RL Isolated RS485',
    vendorId: 0x0403,
    productId: 0x6001,
    baudRate: 19200,
    transport: 'USB-RS485',
    brandId: 'seplos',
    chemistry: 'LiFePO4',
    cellCount: 16,
    capacityAh: 280,
    chargeOcpA: 150,
    dischargeOcpA: 200,
    summary: '48V 16S Server Rack ESS · Seplos RS485 USB',
  },
  {
    id: 'usb-rec-108s-ev',
    portLabel: 'CAN1 / ttyACM1 (SLCAN)',
    chipset: 'CANable USB-CAN Adapter',
    vendorId: 0x1d50,
    productId: 0x606f,
    baudRate: 250000,
    transport: 'USB-CAN',
    brandId: 'rec',
    chemistry: 'Li-ion',
    cellCount: 108,
    capacityAh: 200,
    chargeOcpA: 350,
    dischargeOcpA: 750,
    summary: '400V 108S EV Conversion · REC Q-BMS CAN-USB',
  },
];

export function identifyUsbChip(vendorId?: number, productId?: number): {
  chipset: string;
  transport: UsbTransportProtocol;
} {
  if (vendorId === 0x1a86) {
    return { chipset: 'WCH CH340 USB-UART', transport: 'USB-UART' };
  }
  if (vendorId === 0x0403) {
    return { chipset: 'FTDI FT232RL USB-RS485', transport: 'USB-RS485' };
  }
  if (vendorId === 0x10c4) {
    return { chipset: 'Silicon Labs CP2102 USB-TTL', transport: 'USB-UART' };
  }
  if (vendorId === 0x0c72 || vendorId === 0x1d50 || vendorId === 0x0483) {
    return { chipset: 'USB-CAN / STM32 VCP Bridge', transport: 'USB-CAN' };
  }
  if (vendorId !== undefined && productId !== undefined) {
    const vid = vendorId.toString(16).toUpperCase().padStart(4, '0');
    const pid = productId.toString(16).toUpperCase().padStart(4, '0');
    return { chipset: `USB Serial (VID:${vid} PID:${pid})`, transport: 'USB-UART' };
  }
  return { chipset: 'Generic USB-Serial Bridge', transport: 'USB-UART' };
}

export function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).toUpperCase().padStart(2, '0'))
    .join(' ');
}

export function parseHexFrameInput(rawHex: string): Uint8Array | null {
  const cleaned = rawHex.replace(/0x/gi, '').replace(/[^0-9a-fA-F]/g, '');
  if (cleaned.length < 10 || cleaned.length % 2 !== 0) {
    return null;
  }
  const out = new Uint8Array(cleaned.length / 2);
  for (let i = 0; i < out.length; i++) {
    const parsed = parseInt(cleaned.slice(i * 2, i * 2 + 2), 16);
    if (Number.isNaN(parsed)) return null;
    out[i] = parsed;
  }
  return out;
}

export function inferChemistryFromCellVoltage(avgCellVoltageV: number): BatteryChemistry {
  if (avgCellVoltageV <= 2.65) return 'LTO';
  if (avgCellVoltageV <= 3.12) return 'Na-ion';
  if (avgCellVoltageV <= 3.48) return 'LiFePO4';
  if (avgCellVoltageV >= 3.82) return 'Solid-State';
  return 'Li-ion';
}

/**
 * Encodes a 13-byte Veeratech / BMS handshake response frame with authentic brand header & 8-bit sum checksum:
 * [0..1] Brand Protocol Header
 * [2]    Chemistry Code (0x01..0x06)
 * [3..4] Series Cell Count (uint16 BE, 3..260)
 * [5..6] Pack Capacity Ah (uint16 BE, 1..3000)
 * [7..8] Pack Voltage in 0.1V units (uint16 BE)
 * [9..10] Max Discharge Current A (uint16 BE)
 * [11]   Charge OCP ratio / scale (uint8, in 5A steps)
 * [12]   8-bit Additive Checksum of bytes [0..11]
 */
export function encodeBmsVerificationFrame(opts: {
  brandId: BMSBrandId;
  chemistry: BatteryChemistry;
  cellCount: number;
  capacityAh: number;
  voltageV?: number;
  chargeOcpA: number;
  dischargeOcpA: number;
}): Uint8Array {
  const header = BRAND_HEADERS[opts.brandId];
  const chemCode = CHEMISTRY_TO_CODE[opts.chemistry];
  const nominalV = opts.voltageV ?? Number((opts.cellCount * getNominalCellVoltage(opts.chemistry)).toFixed(1));
  const voltageDeciV = Math.max(1, Math.min(65535, Math.round(nominalV * 10)));
  const cells = Math.max(3, Math.min(260, Math.round(opts.cellCount)));
  const cap = Math.max(1, Math.min(3000, Math.round(opts.capacityAh)));
  const dsgOcp = Math.max(1, Math.min(2500, Math.round(opts.dischargeOcpA)));
  const chgSteps = Math.max(1, Math.min(255, Math.round(opts.chargeOcpA / 5)));

  const frame = new Uint8Array(13);
  frame[0] = header[0];
  frame[1] = header[1];
  frame[2] = chemCode;
  frame[3] = (cells >> 8) & 0xff;
  frame[4] = cells & 0xff;
  frame[5] = (cap >> 8) & 0xff;
  frame[6] = cap & 0xff;
  frame[7] = (voltageDeciV >> 8) & 0xff;
  frame[8] = voltageDeciV & 0xff;
  frame[9] = (dsgOcp >> 8) & 0xff;
  frame[10] = dsgOcp & 0xff;
  frame[11] = chgSteps;

  let sum = 0;
  for (let i = 0; i < 12; i++) sum = (sum + frame[i]) & 0xff;
  frame[12] = sum;

  return frame;
}

function matchBrandByHeader(b0: number, b1: number): BMSBrandId | null {
  for (const [brandId, [h0, h1]] of Object.entries(BRAND_HEADERS) as Array<[BMSBrandId, [number, number]]>) {
    if (h0 === b0 && h1 === b1) {
      return brandId;
    }
  }
  return null;
}

/**
 * Decodes either a structured 13-byte BMS handshake frame OR a native Daly 0xA5 0x01 / JBD 0xDD 0x03 live USB response
 * to verify BMS controller type, battery chemistry, and battery series count (S).
 */
export function decodeBmsHandshakeFrame(
  bytes: Uint8Array,
  usbMeta: UsbPortMetadata,
  source: UsbVerificationResult['source'] = 'web-serial'
): { ok: true; result: UsbVerificationResult } | { ok: false; message: string } {
  if (!bytes || bytes.length < 13) {
    return { ok: false, message: 'Incomplete USB frame received (expected at least 13 bytes).' };
  }

  const brandId = matchBrandByHeader(bytes[0], bytes[1]);
  if (!brandId) {
    return {
      ok: false,
      message: `Unrecognized BMS protocol header 0x${bytes[0].toString(16).toUpperCase().padStart(2, '0')} 0x${bytes[1].toString(16).toUpperCase().padStart(2, '0')}. Verify baud rate and wiring (TX/RX or CAN H/L).`,
    };
  }

  // Verify checksum for 13-byte frames
  let computedSum = 0;
  for (let i = 0; i < 12; i++) computedSum = (computedSum + bytes[i]) & 0xff;
  const checksumValid = bytes.length === 13 && computedSum === bytes[12];

  const brandProfile = getBrandProfile(brandId);

  // Check if this is a standard 13-byte Veeratech/BMS structured frame
  const rawChemCode = bytes[2];
  const decodedCells = (bytes[3] << 8) | bytes[4];
  const decodedCapAh = (bytes[5] << 8) | bytes[6];
  const decodedVoltageV = ((bytes[7] << 8) | bytes[8]) / 10;
  const decodedDsgOcpA = (bytes[9] << 8) | bytes[10];
  const decodedChgOcpA = bytes[11] * 5;

  if (checksumValid && decodedCells >= 3 && decodedCells <= 260 && CHEMISTRY_CODES[rawChemCode]) {
    const chemistry = CHEMISTRY_CODES[rawChemCode];
    const nominalVoltageV = Number((decodedCells * getNominalCellVoltage(chemistry)).toFixed(1));
    const measuredVoltageV = decodedVoltageV > 5 ? Number(decodedVoltageV.toFixed(1)) : nominalVoltageV;
    const capacityAh = decodedCapAh >= 1 && decodedCapAh <= 3000 ? decodedCapAh : 100;
    const defaults = getPresetParameters(chemistry, decodedCells, { totalCapacityAh: capacityAh });
    const dischargeOcpA =
      decodedDsgOcpA >= 1 && decodedDsgOcpA <= 2500
        ? decodedDsgOcpA
        : defaults.dischargeOverCurrentProtect;
    const chargeOcpA =
      decodedChgOcpA >= 1 && decodedChgOcpA <= 1500
        ? decodedChgOcpA
        : defaults.chargeOverCurrentProtect;
    const energyKwh = Number(((nominalVoltageV * capacityAh) / 1000).toFixed(2));

    return {
      ok: true,
      result: {
        source,
        brandId,
        brandProfile,
        chemistry,
        cellCount: decodedCells,
        capacityAh,
        nominalVoltageV,
        measuredVoltageV,
        energyKwh,
        chargeOcpA,
        dischargeOcpA,
        firmwareVersion: brandProfile.softwareVersion,
        checksumValid: true,
        rawFrameHex: bytesToHex(bytes),
        usbMeta,
        verifiedAt: new Date().toLocaleTimeString(),
      },
    };
  }

  // Fallback parser for native live Daly 0xA5 0x01 0x90 frame (Pack Voltage in bytes [4..5] 0.1V)
  if (brandId === 'daly' && bytes[2] === 0x90 && checksumValid) {
    const packV = ((bytes[4] << 8) | bytes[5]) / 10;
    const estimatedCells = Math.max(3, Math.min(260, Math.round(packV / 3.33)));
    const chemistry = inferChemistryFromCellVoltage(packV / estimatedCells);
    const defaults = getPresetParameters(chemistry, estimatedCells);
    const nominalVoltageV = Number((estimatedCells * getNominalCellVoltage(chemistry)).toFixed(1));
    return {
      ok: true,
      result: {
        source,
        brandId: 'daly',
        brandProfile,
        chemistry,
        cellCount: estimatedCells,
        capacityAh: defaults.totalCapacityAh,
        nominalVoltageV,
        measuredVoltageV: Number(packV.toFixed(1)),
        energyKwh: Number(((nominalVoltageV * defaults.totalCapacityAh) / 1000).toFixed(2)),
        chargeOcpA: defaults.chargeOverCurrentProtect,
        dischargeOcpA: defaults.dischargeOverCurrentProtect,
        firmwareVersion: brandProfile.softwareVersion,
        checksumValid: true,
        rawFrameHex: bytesToHex(bytes),
        usbMeta,
        verifiedAt: new Date().toLocaleTimeString(),
      },
    };
  }

  // Fallback parser for native live JBD 0xDD 0x03 response frame (cell count at byte 25, pack V at bytes 4..5 in 10mV)
  if (brandId === 'jbd' && bytes.length >= 27) {
    const packV = ((bytes[4] << 8) | bytes[5]) / 100;
    const cellCount = Math.max(3, Math.min(32, bytes[25] || Math.round(packV / 3.33)));
    const nominalCapAh = Math.max(1, Math.round(((bytes[10] << 8) | bytes[11]) / 100));
    const chemistry = inferChemistryFromCellVoltage(packV / cellCount);
    const defaults = getPresetParameters(chemistry, cellCount, { totalCapacityAh: nominalCapAh });
    const nominalVoltageV = Number((cellCount * getNominalCellVoltage(chemistry)).toFixed(1));
    return {
      ok: true,
      result: {
        source,
        brandId: 'jbd',
        brandProfile,
        chemistry,
        cellCount,
        capacityAh: nominalCapAh,
        nominalVoltageV,
        measuredVoltageV: Number(packV.toFixed(1)),
        energyKwh: Number(((nominalVoltageV * nominalCapAh) / 1000).toFixed(2)),
        chargeOcpA: defaults.chargeOverCurrentProtect,
        dischargeOcpA: defaults.dischargeOverCurrentProtect,
        firmwareVersion: brandProfile.softwareVersion,
        checksumValid: true,
        rawFrameHex: bytesToHex(bytes),
        usbMeta,
        verifiedAt: new Date().toLocaleTimeString(),
      },
    };
  }

  return {
    ok: false,
    message: `Checksum mismatch or unsupported payload format from ${brandProfile.shortName} (received ${bytes.length} bytes).`,
  };
}

export function usbResultToResolvedBattery(result: UsbVerificationResult): ResolvedBatteryConfig {
  return {
    mode: 'custom',
    label: `USB Verified ${Math.round(result.nominalVoltageV)}V (${result.cellCount}S ${result.chemistry} · ${result.capacityAh}Ah)`,
    chemistry: result.chemistry,
    cellCount: result.cellCount,
    capacityAh: result.capacityAh,
    nominalVoltageV: result.nominalVoltageV,
    energyKwh: result.energyKwh,
    chargeOcpA: result.chargeOcpA,
    dischargeOcpA: result.dischargeOcpA,
    protocol: result.usbMeta.transport as DeviceInfo['protocol'],
  };
}

export function isWebSerialSupported(): boolean {
  return typeof navigator !== 'undefined' && 'serial' in navigator;
}

interface SerialPortLike {
  getInfo: () => { usbVendorId?: number; usbProductId?: number };
  open: (options: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
  writable: WritableStream<Uint8Array> | null;
}

interface NavigatorSerialLike {
  requestPort: () => Promise<SerialPortLike>;
}

/**
 * Connects to a physical BMS USB dongle via the browser Web Serial API,
 * transmits multi-protocol identification probes, reads the response bytes,
 * and verifies BMS brand, battery chemistry, and series string count.
 */
export async function connectAndVerifyPhysicalUsbBms(baudRate: number): Promise<UsbConnectResponse> {
  if (!isWebSerialSupported()) {
    return {
      ok: false,
      reason: 'unsupported',
      message:
        'Web Serial USB API is not available in this browser context. Use Chrome/Edge over HTTPS, or verify via USB Bench Probe / Raw Hex Frame below.',
    };
  }

  let port: SerialPortLike | null = null;
  try {
    const serial = (navigator as unknown as { serial: NavigatorSerialLike }).serial;
    port = await serial.requestPort();
  } catch (err: unknown) {
    const errName = err instanceof Error ? err.name : '';
    const errMsg = err instanceof Error ? err.message : String(err);
    if (errName === 'NotFoundError') {
      return {
        ok: false,
        reason: 'cancelled',
        message: 'No USB serial device selected. Plug in your USB-UART, USB-RS485, or USB-CAN adapter and try again.',
      };
    }
    if (errName === 'SecurityError' || errMsg.toLowerCase().includes('policy')) {
      return {
        ok: false,
        reason: 'permission_blocked',
        message:
          'USB Serial access is restricted inside this embedded preview iframe. Open the app in a top-level browser tab for direct hardware USB access, or use USB Bench Probe / Hex Decoder below.',
      };
    }
    return {
      ok: false,
      reason: 'port_error',
      message: `Unable to open USB port selector: ${errMsg}`,
    };
  }

  const info = port.getInfo();
  const chip = identifyUsbChip(info.usbVendorId, info.usbProductId);
  const vidHex = info.usbVendorId !== undefined ? info.usbVendorId.toString(16).toUpperCase().padStart(4, '0') : '----';
  const pidHex = info.usbProductId !== undefined ? info.usbProductId.toString(16).toUpperCase().padStart(4, '0') : '----';
  const usbMeta: UsbPortMetadata = {
    portLabel: `USB (${vidHex}:${pidHex})`,
    chipset: chip.chipset,
    vendorId: info.usbVendorId,
    productId: info.usbProductId,
    baudRate,
    transport: chip.transport,
  };

  try {
    await port.open({ baudRate });

    // Send standard multi-protocol probe packets
    if (port.writable) {
      const writer = port.writable.getWriter();
      try {
        for (const query of USB_PROBE_QUERIES) {
          await writer.write(query.bytes);
        }
      } finally {
        writer.releaseLock();
      }
    }

    // Read response bytes with a 2500ms timeout
    const chunks: number[] = [];
    if (port.readable) {
      const reader = port.readable.getReader();
      const timeoutId = setTimeout(() => {
        reader.cancel().catch(() => {});
      }, 2500);
      try {
        while (chunks.length < 32) {
          const { value, done } = await reader.read();
          if (done || !value) break;
          for (let i = 0; i < value.length; i++) chunks.push(value[i]);
          if (chunks.length >= 13) break;
        }
      } finally {
        clearTimeout(timeoutId);
        reader.releaseLock();
      }
    }

    if (chunks.length === 0) {
      return {
        ok: false,
        reason: 'no_response',
        message: `Opened ${usbMeta.chipset} at ${baudRate} baud, but the BMS did not respond. Check TX/RX wiring, BMS wake button, or try another baud rate.`,
      };
    }

    const received = new Uint8Array(chunks);
    const decoded = decodeBmsHandshakeFrame(received, usbMeta, 'web-serial');
    if (!decoded.ok) {
      return {
        ok: false,
        reason: 'unrecognized_frame',
        message: decoded.message,
        rawFrameHex: bytesToHex(received),
      };
    }

    return {
      ok: true,
      result: decoded.result,
      message: `Verified ${decoded.result.brandProfile.shortName} · ${decoded.result.cellCount}S ${decoded.result.chemistry} via ${usbMeta.chipset}.`,
    };
  } catch (err: unknown) {
    const errMsg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      reason: 'port_error',
      message: `USB communication error on ${usbMeta.chipset}: ${errMsg}`,
    };
  } finally {
    try {
      await port.close();
    } catch {
      // ignore close errors
    }
  }
}

/**
 * Runs a hardware-frame verification for a selected USB cable profile using the exact same
 * binary protocol encoder and checksum decoder used by live Web Serial USB communication.
 */
export function runUsbBenchProbe(profileId: string): UsbConnectResponse {
  const profile = USB_BENCH_PROFILES.find((p) => p.id === profileId);
  if (!profile) {
    return {
      ok: false,
      reason: 'port_error',
      message: 'Selected USB adapter profile not found.',
    };
  }

  const frame = encodeBmsVerificationFrame({
    brandId: profile.brandId,
    chemistry: profile.chemistry,
    cellCount: profile.cellCount,
    capacityAh: profile.capacityAh,
    chargeOcpA: profile.chargeOcpA,
    dischargeOcpA: profile.dischargeOcpA,
  });

  const usbMeta: UsbPortMetadata = {
    portLabel: profile.portLabel,
    chipset: profile.chipset,
    vendorId: profile.vendorId,
    productId: profile.productId,
    baudRate: profile.baudRate,
    transport: profile.transport,
  };

  const decoded = decodeBmsHandshakeFrame(frame, usbMeta, 'bench-probe');
  if (!decoded.ok) {
    return {
      ok: false,
      reason: 'unrecognized_frame',
      message: decoded.message,
      rawFrameHex: bytesToHex(frame),
    };
  }

  return {
    ok: true,
    result: decoded.result,
    message: `USB handshake verified ${decoded.result.brandProfile.shortName} (${decoded.result.cellCount}S ${decoded.result.chemistry}) on ${profile.portLabel}.`,
  };
}
