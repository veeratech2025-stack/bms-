import { BMSBrandId, BatteryChemistry, DeviceInfo } from '../types/bms';
import { PACK_PRESETS, PackPreset, getNominalCellVoltage } from './bms-math';
import { BMSBrandProfile, BMS_BRANDS } from './bms-profiles';

export type HomeBatteryMode = 'preset' | 'custom';

export interface CustomBatteryDraft {
  chemistry: BatteryChemistry | null;
  cellCount: string;
  capacityAh: string;
  chargeOcpA: string;
  dischargeOcpA: string;
}

export interface HomeSetupSelection {
  brandId: BMSBrandId | null;
  batteryMode: HomeBatteryMode;
  presetId: string | null;
  customConfig: CustomBatteryDraft;
}

export interface ResolvedBatteryConfig {
  mode: HomeBatteryMode;
  label: string;
  chemistry: BatteryChemistry;
  cellCount: number;
  capacityAh: number;
  nominalVoltageV: number;
  energyKwh: number;
  chargeOcpA: number;
  dischargeOcpA: number;
  defaultCurrentA?: number;
  protocol?: DeviceInfo['protocol'];
  presetId?: string;
}

export interface HomeSetupValidation {
  canProceed: boolean;
  hasBrand: boolean;
  hasValidBattery: boolean;
  missingSteps: string[];
  fieldErrors: Record<string, string>;
  compatibilityNote: string | null;
  resolvedBrand: BMSBrandProfile | null;
  resolvedBattery: ResolvedBatteryConfig | null;
}

export function createInitialHomeSetupSelection(): HomeSetupSelection {
  return {
    brandId: null,
    batteryMode: 'preset',
    presetId: null,
    customConfig: {
      chemistry: null,
      cellCount: '',
      capacityAh: '',
      chargeOcpA: '',
      dischargeOcpA: '',
    },
  };
}

export function shouldAutoStartWorkspace(search: string): boolean {
  try {
    const params = new URLSearchParams(search);
    return params.get('autostart') === '1';
  } catch {
    return false;
  }
}

export function findPackPresetById(presetId: string | null): PackPreset | null {
  if (!presetId) return null;
  return PACK_PRESETS.find((p) => p.id === presetId) ?? null;
}

export function validateHomeSetup(selection: HomeSetupSelection): HomeSetupValidation {
  const missingSteps: string[] = [];
  const fieldErrors: Record<string, string> = {};

  // 1. Validate BMS Controller Brand Selection
  const resolvedBrand = selection.brandId
    ? BMS_BRANDS.find((b) => b.id === selection.brandId) ?? null
    : null;
  const hasBrand = resolvedBrand !== null;
  if (!hasBrand) {
    missingSteps.push('Select a BMS controller configuration');
  }

  // 2. Validate Battery Pack Configuration (Preset or Custom Manual)
  let resolvedBattery: ResolvedBatteryConfig | null = null;

  if (selection.batteryMode === 'preset') {
    const preset = findPackPresetById(selection.presetId);
    if (!preset) {
      missingSteps.push('Select a battery pack configuration');
    } else {
      resolvedBattery = {
        mode: 'preset',
        label: preset.label,
        chemistry: preset.chemistry,
        cellCount: preset.cellCount,
        capacityAh: preset.capacityAh,
        nominalVoltageV: preset.nominalVoltage,
        energyKwh: preset.energyKwh,
        chargeOcpA: preset.chargeOcpA,
        dischargeOcpA: preset.dischargeOcpA,
        defaultCurrentA: preset.defaultCurrentA,
        protocol: preset.protocol,
        presetId: preset.id,
      };
    }
  } else {
    const { chemistry, cellCount, capacityAh, chargeOcpA, dischargeOcpA } = selection.customConfig;

    if (!chemistry) {
      fieldErrors.chemistry = 'Select a battery chemistry';
    }

    const parsedCells = Number(cellCount.trim());
    if (!cellCount.trim() || !Number.isInteger(parsedCells) || parsedCells < 3 || parsedCells > 260) {
      fieldErrors.cellCount = 'Enter an integer series count between 3S and 260S';
    }

    const parsedCap = Number(capacityAh.trim());
    if (!capacityAh.trim() || !Number.isFinite(parsedCap) || parsedCap < 1 || parsedCap > 3000) {
      fieldErrors.capacityAh = 'Enter pack capacity between 1 Ah and 3000 Ah';
    }

    const parsedChgOcp = Number(chargeOcpA.trim());
    if (!chargeOcpA.trim() || !Number.isFinite(parsedChgOcp) || parsedChgOcp < 1 || parsedChgOcp > 1500) {
      fieldErrors.chargeOcpA = 'Enter charge OCP limit between 1 A and 1500 A';
    }

    const parsedDsgOcp = Number(dischargeOcpA.trim());
    if (!dischargeOcpA.trim() || !Number.isFinite(parsedDsgOcp) || parsedDsgOcp < 1 || parsedDsgOcp > 2500) {
      fieldErrors.dischargeOcpA = 'Enter discharge OCP limit between 1 A and 2500 A';
    }

    if (Object.keys(fieldErrors).length === 0 && chemistry) {
      const nominalVoltageV = Number((parsedCells * getNominalCellVoltage(chemistry)).toFixed(1));
      const energyKwh = Number(((nominalVoltageV * parsedCap) / 1000).toFixed(2));
      resolvedBattery = {
        mode: 'custom',
        label: `Custom ${Math.round(nominalVoltageV)}V (${parsedCells}S ${chemistry} · ${parsedCap}Ah)`,
        chemistry,
        cellCount: parsedCells,
        capacityAh: parsedCap,
        nominalVoltageV,
        energyKwh,
        chargeOcpA: parsedChgOcp,
        dischargeOcpA: parsedDsgOcp,
      };
    } else {
      missingSteps.push('Complete manual custom battery configuration');
    }
  }

  const hasValidBattery = resolvedBattery !== null;

  let compatibilityNote: string | null = null;
  if (resolvedBrand && resolvedBattery) {
    if (resolvedBattery.cellCount > resolvedBrand.maxCells) {
      compatibilityNote = `${resolvedBrand.shortName} standard hardware covers ${resolvedBrand.minCells}S–${resolvedBrand.maxCells}S; Veeratech will simulate extended ${resolvedBattery.cellCount}S modular scaling.`;
    } else if (resolvedBattery.cellCount < resolvedBrand.minCells) {
      compatibilityNote = `${resolvedBrand.shortName} typically starts at ${resolvedBrand.minCells}S; Veeratech will apply low-string bench calibration for ${resolvedBattery.cellCount}S.`;
    }
  }

  return {
    canProceed: hasBrand && hasValidBattery,
    hasBrand,
    hasValidBattery,
    missingSteps,
    fieldErrors,
    compatibilityNote,
    resolvedBrand,
    resolvedBattery,
  };
}
