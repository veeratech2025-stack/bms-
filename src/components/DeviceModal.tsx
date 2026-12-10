import React, { useState } from 'react';
import { useBMS } from '../context/BMSContext';
import { BMSBrandId, BatteryChemistry, DeviceInfo } from '../types/bms';
import { PACK_PRESETS } from '../utils/bms-math';
import { buildDeviceInfoForBrand, getBrandProfile } from '../utils/bms-profiles';
import {
  X,
  Bluetooth,
  RefreshCw,
  CheckCircle2,
  Cpu,
  Radio,
  Car
} from 'lucide-react';

export const DeviceModal: React.FC = () => {
  const {
    isDeviceModalOpen,
    setIsDeviceModalOpen,
    state,
    reconnectDevice,
    disconnectDevice,
    applyPackPreset,
    selectBrand,
  } = useBMS();

  const [isScanning, setIsScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState<string | null>(null);

  if (!isDeviceModalOpen) return null;

  const discoveredDevices: Array<{
    brandId: BMSBrandId;
    presetId: string;
    chemistry: BatteryChemistry;
    cellCount: number;
    capacity: number;
    nominalVoltage: number;
    dischargeOcpA: number;
    protocol: DeviceInfo['protocol'];
    isEvPack?: boolean;
  }> = [
    {
      brandId: 'orion',
      presetId: 'ev-800v-216s-nmc',
      chemistry: 'Li-ion',
      cellCount: 216,
      capacity: 150,
      nominalVoltage: 800,
      dischargeOcpA: 1000,
      protocol: 'Dual CAN / OBD-II',
      isEvPack: true,
    },
    {
      brandId: 'batrium',
      presetId: 'ev-900v-240s-nmc',
      chemistry: 'Li-ion',
      cellCount: 240,
      capacity: 150,
      nominalVoltage: 900,
      dischargeOcpA: 1200,
      protocol: 'Wi-Fi / CAN',
      isEvPack: true,
    },
    {
      brandId: 'rec',
      presetId: 'ev-600v-162s-nmc',
      chemistry: 'Li-ion',
      cellCount: 162,
      capacity: 220,
      nominalVoltage: 600,
      dischargeOcpA: 900,
      protocol: 'CAN 2.0B',
      isEvPack: true,
    },
    {
      brandId: 'daly',
      presetId: 'ev-400v-120s-lfp',
      chemistry: 'LiFePO4',
      cellCount: 120,
      capacity: 200,
      nominalVoltage: 400,
      dischargeOcpA: 650,
      protocol: 'CAN 2.0B',
      isEvPack: true,
    },
    {
      brandId: 'jk',
      presetId: 'ess-48v-16s-naion',
      chemistry: 'Na-ion',
      cellCount: 16,
      capacity: 100,
      nominalVoltage: 48,
      dischargeOcpA: 150,
      protocol: 'BLE 5.0',
    },
    {
      brandId: 'seplos',
      presetId: 'ess-48v-16s-280ah',
      chemistry: 'LiFePO4',
      cellCount: 16,
      capacity: 280,
      nominalVoltage: 51.2,
      dischargeOcpA: 200,
      protocol: 'RS485',
    },
    {
      brandId: 'ant',
      presetId: 'lev-72v-20s-emoto',
      chemistry: 'Li-ion',
      cellCount: 20,
      capacity: 80,
      nominalVoltage: 74,
      dischargeOcpA: 400,
      protocol: 'CAN 2.0B',
    },
    {
      brandId: 'jbd',
      presetId: 'uav-6s-lipo',
      chemistry: 'LiPo',
      cellCount: 6,
      capacity: 22,
      nominalVoltage: 22.2,
      dischargeOcpA: 180,
      protocol: 'UART',
    },
    {
      brandId: 'daly',
      presetId: 'std-48v-16s-lfp',
      chemistry: 'LiFePO4',
      cellCount: 16,
      capacity: 100,
      nominalVoltage: 51.2,
      dischargeOcpA: 120,
      protocol: 'BLE 5.0',
    },
  ];

  const handleSimulatedScan = () => {
    setIsScanning(true);
    setScanStatus('Scanning BLE 5.0, RS485, UART & Automotive CAN 2.0B buses...');
    setTimeout(() => {
      setIsScanning(false);
      setScanStatus(`Discovered ${discoveredDevices.length} Smart BMS controllers across 8 brands`);
    }, 800);
  };

  const handleWebBluetoothRequest = async () => {
    if (typeof navigator !== 'undefined' && 'bluetooth' in navigator) {
      try {
        setScanStatus('Opening browser Web Bluetooth dialog...');
        const navBle = (navigator as unknown as { bluetooth: { requestDevice: (opt: unknown) => Promise<unknown> } }).bluetooth;
        const device = await navBle.requestDevice({
          acceptAllDevices: true,
          optionalServices: ['battery_service', 0xff00],
        });
        setScanStatus(`Connected to Web Bluetooth device: ${(device as { name?: string }).name || 'Smart BMS'}`);
        reconnectDevice({ name: (device as { name?: string }).name || 'Web-BLE-Smart-BMS' });
      } catch {
        setScanStatus('Web Bluetooth request cancelled or device not selected.');
      }
    } else {
      setScanStatus('Web Bluetooth is supported on Chrome/Edge with HTTPS or local origin.');
    }
  };

  const handleSelectDevice = (item: typeof discoveredDevices[0]) => {
    const preset = PACK_PRESETS.find((p) => p.id === item.presetId);
    const builtDevice = buildDeviceInfoForBrand(item.brandId, {
      chemistry: item.chemistry,
      cellCount: item.cellCount,
      capacityAh: item.capacity,
      voltage: item.nominalVoltage,
      dischargeOcpA: item.dischargeOcpA,
      protocol: item.protocol,
    });
    selectBrand(item.brandId);
    if (preset) {
      applyPackPreset(preset, { switchBrand: false });
    }
    reconnectDevice(builtDevice);
    setIsDeviceModalOpen(false);
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-2xl max-h-[90vh] shadow-2xl overflow-hidden flex flex-col">
        {/* Modal Header */}
        <div className="p-4 sm:p-5 border-b border-slate-800 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 text-blue-400 border border-blue-500/30 flex items-center justify-center">
              <Bluetooth className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white tracking-wide">
                Universal BMS BLE, CAN-Bus &amp; RS485 Scanner
              </h2>
              <p className="text-xs text-slate-400 font-mono mt-0.5">
                Pair Daly, JK, JBD, ANT, Orion BMS 2, REC, Seplos &amp; Batrium controllers
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsDeviceModalOpen(false)}
            aria-label="Close Device Connection Modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-5 space-y-4 text-xs overflow-y-auto">
          {/* Scan Actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={handleSimulatedScan}
              disabled={isScanning}
              className="flex-1 py-2 px-3 rounded-xl bg-red-600 hover:bg-red-500 text-white font-semibold flex items-center justify-center gap-1.5 transition-all shadow-md shadow-red-600/20 disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isScanning ? 'animate-spin' : ''}`} />
              <span>{isScanning ? 'Scanning BLE / CAN / RS485...' : 'Scan All BMS Controllers'}</span>
            </button>

            <button
              onClick={handleWebBluetoothRequest}
              className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-300 font-medium flex items-center gap-1.5 transition-colors"
            >
              <Radio className="w-3.5 h-3.5 text-blue-400" />
              <span>Web Bluetooth API</span>
            </button>
          </div>

          {scanStatus && (
            <p className="text-[11px] text-slate-400 font-mono bg-slate-800/60 p-2 rounded-lg border border-slate-700">
              {scanStatus}
            </p>
          )}

          {/* Discovered Devices List */}
          <div className="space-y-2 mt-2">
            <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider">
              Discovered Controllers (8 Prominent BMS Platforms)
            </span>

            <div className="space-y-2 max-h-[48vh] overflow-y-auto pr-1">
              {discoveredDevices.map((item, idx) => {
                const brand = getBrandProfile(item.brandId);
                const previewDevice = buildDeviceInfoForBrand(item.brandId, {
                  chemistry: item.chemistry,
                  cellCount: item.cellCount,
                  capacityAh: item.capacity,
                  voltage: item.nominalVoltage,
                  dischargeOcpA: item.dischargeOcpA,
                  protocol: item.protocol,
                });
                const isCurrent = state.deviceInfo.name === previewDevice.name;

                return (
                  <div
                    key={idx}
                    className={`p-3.5 rounded-xl border flex items-center justify-between gap-3 transition-all ${
                      isCurrent
                        ? 'bg-red-950/20 border-red-500/40'
                        : item.isEvPack
                        ? 'bg-cyan-950/15 border-cyan-500/25 hover:border-cyan-500/50'
                        : 'bg-slate-800/40 border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 text-white ${brand.accentBg}`}
                      >
                        {item.isEvPack ? <Car className="w-4 h-4" /> : <Cpu className="w-4 h-4" />}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <h4 className="font-bold text-sm text-white truncate">{previewDevice.name}</h4>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded font-mono font-bold text-white ${brand.accentBg}`}>
                            {brand.shortName}
                          </span>
                          <span className="text-[10px] px-1.5 py-0.5 rounded font-mono font-semibold bg-slate-800 text-slate-300">
                            {item.cellCount}S {item.chemistry}
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 font-mono mt-0.5 truncate">
                          {brand.topology} &bull; {brand.balancingSpec} &bull; {item.nominalVoltage}V / {item.dischargeOcpA}A
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <div className="text-right font-mono text-[11px] hidden sm:block">
                        <div className="text-slate-300 font-bold">{previewDevice.rssi} dBm</div>
                        <div className="text-slate-400">{item.protocol}</div>
                      </div>

                      {isCurrent ? (
                        <span className="px-3 py-1.5 rounded-lg bg-emerald-500/20 text-emerald-400 border border-emerald-500/30 font-semibold text-xs flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Connected
                        </span>
                      ) : (
                        <button
                          onClick={() => handleSelectDevice(item)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-semibold text-xs transition-colors cursor-pointer"
                        >
                          Connect
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="p-4 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Connected: <strong className="text-white">{state.deviceInfo.brandName} ({state.deviceInfo.name})</strong></span>
          <button
            onClick={() => disconnectDevice()}
            className="text-red-400 hover:text-red-300 font-medium"
          >
            Disconnect Link
          </button>
        </div>
      </div>
    </div>
  );
};
