import { BatteryState, BMSParameters, ProtectionAlarm } from '../types/bms';
import { computeCellStats, evaluateProtections } from './bms-math';

export interface ManualBMSInput {
  packVoltage: string;
  current: string;
  soc: string;
  soh: string;
  cycles: string;
  t1Mos: string;
  t2Battery1: string;
  t3Battery2: string;
  t4Ambient: string;
  useCustomCells?: boolean;
  cellVoltages?: string[];
}

export interface ManualInputResult {
  valid: boolean;
  errors: Record<string, string>;
  nextState?: Partial<BatteryState> & {
    autoCutCharge: boolean;
    autoCutDischarge: boolean;
  };
}

function parseStrictNumber(raw: string | undefined): number | null {
  if (raw === undefined || raw.trim() === '') return null;
  const num = Number(raw.trim());
  if (!Number.isFinite(num)) return null;
  return num;
}

/**
 * Creates an initial ManualBMSInput form snapshot from the current BatteryState.
 */
export function stateToManualInput(state: BatteryState): ManualBMSInput {
  return {
    packVoltage: state.voltage.toFixed(2),
    current: state.current.toFixed(1),
    soc: state.soc.toFixed(1),
    soh: String(state.soh),
    cycles: String(state.cycles),
    t1Mos: state.temperatures.t1Mos.toFixed(1),
    t2Battery1: state.temperatures.t2Battery1.toFixed(1),
    t3Battery2: state.temperatures.t3Battery2.toFixed(1),
    t4Ambient: state.temperatures.t4Ambient.toFixed(1),
    useCustomCells: false,
    cellVoltages: state.cellVoltages.map((v) => v.toFixed(3)),
  };
}

/**
 * Evaluates which MOSFET gates must be cut off given active protection alarms.
 */
export function determineMosCutoffs(alarms: ProtectionAlarm[]): {
  autoCutCharge: boolean;
  autoCutDischarge: boolean;
} {
  let autoCutCharge = false;
  let autoCutDischarge = false;

  for (const alarm of alarms) {
    if (
      alarm.id === 'COVP' ||
      alarm.id === 'POVP' ||
      alarm.id === 'COCP' ||
      alarm.id === 'CHG_OTP' ||
      alarm.id === 'CHG_LTP'
    ) {
      autoCutCharge = true;
    }
    if (
      alarm.id === 'CUVP' ||
      alarm.id === 'PUVP' ||
      alarm.id === 'DOCP' ||
      alarm.id === 'DSG_OTP'
    ) {
      autoCutDischarge = true;
    }
    if (alarm.id === 'MOS_OTP') {
      autoCutCharge = true;
      autoCutDischarge = true;
    }
  }

  return { autoCutCharge, autoCutDischarge };
}

/**
 * Computes active balancing flags for each cell based on current BMS parameters.
 */
export function computeBalancingFlags(
  cellVoltages: number[],
  balanceMosOn: boolean,
  params: BMSParameters
): boolean[] {
  const stats = computeCellStats(cellVoltages);
  const canBalance = balanceMosOn && stats.maxVoltage >= params.balanceStartVoltage;
  return cellVoltages.map(
    (v) => canBalance && v >= stats.minVoltage + params.balanceDeltaThreshold
  );
}

/**
 * Validates user-submitted manual BMS data and computes the next BatteryState snapshot.
 * Never silently substitutes fallback values when required inputs are empty or invalid.
 */
export function parseAndValidateManualInput(
  input: ManualBMSInput,
  currentState: BatteryState,
  params: BMSParameters
): ManualInputResult {
  const errors: Record<string, string> = {};

  const soc = parseStrictNumber(input.soc);
  if (soc === null) {
    errors.soc = 'SOC is required';
  } else if (soc < 0 || soc > 100) {
    errors.soc = 'SOC must be between 0% and 100%';
  }

  const current = parseStrictNumber(input.current);
  if (current === null) {
    errors.current = 'Current is required';
  } else if (current < -2500 || current > 1500) {
    errors.current = 'Current must be between -2500 A and +1500 A';
  }

  const soh = parseStrictNumber(input.soh);
  if (soh === null) {
    errors.soh = 'SOH is required';
  } else if (soh < 0 || soh > 100) {
    errors.soh = 'SOH must be between 0% and 100%';
  }

  const cycles = parseStrictNumber(input.cycles);
  if (cycles === null) {
    errors.cycles = 'Cycles is required';
  } else if (cycles < 0 || cycles > 50000 || !Number.isInteger(cycles)) {
    errors.cycles = 'Cycles must be a whole number (0 - 50000)';
  }

  const t1Mos = parseStrictNumber(input.t1Mos);
  if (t1Mos === null) {
    errors.t1Mos = 'T1 MOS temp is required';
  } else if (t1Mos < -40 || t1Mos > 150) {
    errors.t1Mos = 'T1 must be between -40°C and 150°C';
  }

  const t2Battery1 = parseStrictNumber(input.t2Battery1);
  if (t2Battery1 === null) {
    errors.t2Battery1 = 'T2 Cell 1 temp is required';
  } else if (t2Battery1 < -40 || t2Battery1 > 120) {
    errors.t2Battery1 = 'T2 must be between -40°C and 120°C';
  }

  const t3Battery2 = parseStrictNumber(input.t3Battery2);
  if (t3Battery2 === null) {
    errors.t3Battery2 = 'T3 Cell 2 temp is required';
  } else if (t3Battery2 < -40 || t3Battery2 > 120) {
    errors.t3Battery2 = 'T3 must be between -40°C and 120°C';
  }

  const t4Ambient = parseStrictNumber(input.t4Ambient);
  if (t4Ambient === null) {
    errors.t4Ambient = 'T4 Ambient temp is required';
  } else if (t4Ambient < -40 || t4Ambient > 100) {
    errors.t4Ambient = 'T4 must be between -40°C and 100°C';
  }

  // Resolve cell voltages & total pack voltage
  let resolvedCellVoltages: number[] = [];
  const minPackV = Number((params.cellCount * 1.0).toFixed(2));
  const maxPackV = Number((params.cellCount * 4.6).toFixed(2));

  if (input.useCustomCells && input.cellVoltages && input.cellVoltages.length === params.cellCount) {
    for (let i = 0; i < params.cellCount; i++) {
      const cv = parseStrictNumber(input.cellVoltages[i]);
      if (cv === null) {
        errors[`cell_${i}`] = `Cell #${i + 1} voltage is required`;
      } else if (cv < 1.0 || cv > 4.6) {
        errors[`cell_${i}`] = `Cell #${i + 1} must be 1.000V - 4.600V`;
      } else {
        resolvedCellVoltages.push(Number(cv.toFixed(4)));
      }
    }
  } else {
    const packV = parseStrictNumber(input.packVoltage);
    if (packV === null) {
      errors.packVoltage = 'Pack voltage is required';
    } else if (packV < minPackV || packV > maxPackV) {
      errors.packVoltage = `Pack voltage for ${params.cellCount}S must be ${minPackV}V - ${maxPackV}V`;
    } else {
      // Preserve relative cell spread when scaling to new pack voltage,
      // unless existing sum is zero.
      const existingSum = currentState.cellVoltages.reduce((a, b) => a + b, 0);
      if (existingSum > 0 && currentState.cellVoltages.length === params.cellCount) {
        const deltaPerCell = (packV - existingSum) / params.cellCount;
        resolvedCellVoltages = currentState.cellVoltages.map((v) =>
          Number(Math.max(1.0, Math.min(4.6, v + deltaPerCell)).toFixed(4))
        );
        // Adjust rounding residual on cell 0 so sum matches entered pack voltage closely
        const actualSum = resolvedCellVoltages.reduce((a, b) => a + b, 0);
        const residual = packV - actualSum;
        resolvedCellVoltages[0] = Number((resolvedCellVoltages[0] + residual).toFixed(4));
      } else {
        const perCell = Number((packV / params.cellCount).toFixed(4));
        resolvedCellVoltages = Array(params.cellCount).fill(perCell);
      }
    }
  }

  if (Object.keys(errors).length > 0) {
    return { valid: false, errors };
  }

  const totalVoltage = Number(
    resolvedCellVoltages.reduce((a, b) => a + b, 0).toFixed(3)
  );
  const validCurrent = current as number;
  const validSoc = soc as number;
  const temperatures = {
    t1Mos: Number((t1Mos as number).toFixed(1)),
    t2Battery1: Number((t2Battery1 as number).toFixed(1)),
    t3Battery2: Number((t3Battery2 as number).toFixed(1)),
    t4Ambient: Number((t4Ambient as number).toFixed(1)),
  };

  const activeAlarms = evaluateProtections(
    {
      cellVoltages: resolvedCellVoltages,
      voltage: totalVoltage,
      current: validCurrent,
      temperatures,
      chargeMosOn: currentState.chargeMosOn,
      dischargeMosOn: currentState.dischargeMosOn,
    },
    params
  );

  const { autoCutCharge, autoCutDischarge } = determineMosCutoffs(activeAlarms);
  const nextChargeMos = autoCutCharge ? false : currentState.chargeMosOn;
  const nextDischargeMos = autoCutDischarge ? false : currentState.dischargeMosOn;

  const balancingCells = computeBalancingFlags(
    resolvedCellVoltages,
    currentState.balanceMosOn,
    params
  );

  const remainingCapacityAh = Number(
    ((validSoc / 100) * params.totalCapacityAh).toFixed(2)
  );
  const power = Number((totalVoltage * validCurrent).toFixed(1));

  return {
    valid: true,
    errors: {},
    nextState: {
      cellVoltages: resolvedCellVoltages,
      voltage: totalVoltage,
      current: Number(validCurrent.toFixed(1)),
      power,
      soc: Number(validSoc.toFixed(1)),
      soh: Math.round(soh as number),
      cycles: cycles as number,
      remainingCapacityAh,
      temperatures,
      balancingCells,
      activeAlarms,
      chargeMosOn: nextChargeMos,
      dischargeMosOn: nextDischargeMos,
      autoCutCharge,
      autoCutDischarge,
    },
  };
}

/**
 * Validates and computes next BMS state after updating a single cell's voltage.
 */
export function parseAndApplySingleCellVoltage(
  cellIndex: number,
  rawVoltage: string,
  currentState: BatteryState,
  params: BMSParameters
): ManualInputResult {
  const errors: Record<string, string> = {};
  if (cellIndex < 0 || cellIndex >= currentState.cellVoltages.length) {
    errors.cellVoltage = 'Invalid cell index';
    return { valid: false, errors };
  }

  const parsed = parseStrictNumber(rawVoltage);
  if (parsed === null) {
    errors.cellVoltage = 'Cell voltage is required';
    return { valid: false, errors };
  }
  if (parsed < 1.0 || parsed > 4.6) {
    errors.cellVoltage = 'Cell voltage must be between 1.000 V and 4.600 V';
    return { valid: false, errors };
  }

  const nextCells = [...currentState.cellVoltages];
  nextCells[cellIndex] = Number(parsed.toFixed(4));
  const totalVoltage = Number(nextCells.reduce((a, b) => a + b, 0).toFixed(3));
  const power = Number((totalVoltage * currentState.current).toFixed(1));

  const activeAlarms = evaluateProtections(
    {
      cellVoltages: nextCells,
      voltage: totalVoltage,
      current: currentState.current,
      temperatures: currentState.temperatures,
      chargeMosOn: currentState.chargeMosOn,
      dischargeMosOn: currentState.dischargeMosOn,
    },
    params
  );

  const { autoCutCharge, autoCutDischarge } = determineMosCutoffs(activeAlarms);
  const nextChargeMos = autoCutCharge ? false : currentState.chargeMosOn;
  const nextDischargeMos = autoCutDischarge ? false : currentState.dischargeMosOn;
  const balancingCells = computeBalancingFlags(
    nextCells,
    currentState.balanceMosOn,
    params
  );

  return {
    valid: true,
    errors: {},
    nextState: {
      cellVoltages: nextCells,
      voltage: totalVoltage,
      power,
      balancingCells,
      activeAlarms,
      chargeMosOn: nextChargeMos,
      dischargeMosOn: nextDischargeMos,
      autoCutCharge,
      autoCutDischarge,
    },
  };
}
