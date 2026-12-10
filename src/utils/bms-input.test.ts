import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAndValidateManualInput,
  parseAndApplySingleCellVoltage,
  stateToManualInput,
} from './bms-input';
import { getPresetParameters } from './bms-math';
import { BatteryState } from '../types/bms';

function makeMockState(cellCount = 16): BatteryState {
  const cellVoltages = Array.from({ length: cellCount }, () => 3.33);
  const totalV = Number(cellVoltages.reduce((a, b) => a + b, 0).toFixed(3));
  return {
    soc: 80,
    soh: 99,
    voltage: totalV,
    current: 10,
    power: Number((totalV * 10).toFixed(1)),
    remainingCapacityAh: 80,
    cycles: 100,
    cellVoltages,
    cellResistances: Array(cellCount).fill(0.28),
    temperatures: {
      t1Mos: 30,
      t2Battery1: 25,
      t3Battery2: 25,
      t4Ambient: 24,
    },
    balancingCells: Array(cellCount).fill(false),
    chargeMosOn: true,
    dischargeMosOn: true,
    balanceMosOn: true,
    heatingMosOn: false,
    buzzerEnabled: true,
    connectionStatus: 'connected',
    deviceInfo: {
      brandId: 'daly',
      brandName: 'Daly Smart BMS',
      name: 'DL-BMS-48V100A-16S',
      model: 'DALY-SMART-BMS-16S100A',
      serialNumber: 'DL20241023-8842',
      hardwareVersion: 'BMS-HW-V2.4',
      softwareVersion: 'BMS-SW-V3.8.2',
      protocol: 'BLE 5.0',
      topology: 'Centralized',
      switchArchitecture: 'MOSFET',
      balancingSpec: 'Passive 35mA / 1A Active',
      rssi: -58,
      productionDate: '2024-06-18',
    },
    activeAlarms: [],
  };
}

test('parseAndValidateManualInput applies valid pack data accurately', () => {
  const params = getPresetParameters('LiFePO4', 16);
  const current = makeMockState(16);
  const input = stateToManualInput(current);

  input.packVoltage = '54.40';
  input.current = '-25.5';
  input.soc = '64.5';
  input.t1Mos = '42.0';
  input.t2Battery1 = '30.5';
  input.t3Battery2 = '31.0';
  input.t4Ambient = '26.0';
  input.cycles = '145';
  input.soh = '97';

  const result = parseAndValidateManualInput(input, current, params);
  assert.equal(result.valid, true);
  assert.ok(result.nextState);
  assert.equal(result.nextState.voltage, 54.4);
  assert.equal(result.nextState.current, -25.5);
  assert.equal(result.nextState.soc, 64.5);
  assert.equal(result.nextState.remainingCapacityAh, 64.5);
  assert.equal(result.nextState.power, Number((54.4 * -25.5).toFixed(1)));
  assert.equal(result.nextState.temperatures?.t1Mos, 42);
  assert.equal(result.nextState.cycles, 145);
  assert.equal(result.nextState.soh, 97);
  assert.equal(result.nextState.activeAlarms?.length, 0);
  assert.equal(result.nextState.chargeMosOn, true);
  assert.equal(result.nextState.dischargeMosOn, true);
});

test('parseAndValidateManualInput rejects empty and out-of-range inputs', () => {
  const params = getPresetParameters('LiFePO4', 16);
  const current = makeMockState(16);
  const input = stateToManualInput(current);

  input.soc = '';
  input.packVoltage = '120'; // Way above 16 * 4.6V
  input.current = 'abc';
  input.t1Mos = '200';

  const result = parseAndValidateManualInput(input, current, params);
  assert.equal(result.valid, false);
  assert.ok(result.errors.soc);
  assert.ok(result.errors.packVoltage);
  assert.ok(result.errors.current);
  assert.ok(result.errors.t1Mos);
});

test('parseAndValidateManualInput trips protection alarms and cuts MOS when limits are breached', () => {
  const params = getPresetParameters('LiFePO4', 16);
  const current = makeMockState(16);
  const input = stateToManualInput(current);

  // Exceed 60A charge overcurrent limit
  input.current = '85.0';

  const result = parseAndValidateManualInput(input, current, params);
  assert.equal(result.valid, true);
  assert.ok(result.nextState);
  assert.equal(result.nextState.autoCutCharge, true);
  assert.equal(result.nextState.chargeMosOn, false);
  assert.equal(result.nextState.dischargeMosOn, true);
  assert.ok(result.nextState.activeAlarms?.some((a) => a.id === 'COCP'));
});

test('parseAndValidateManualInput supports custom individual cell voltages', () => {
  const params = getPresetParameters('LiFePO4', 4);
  const current = makeMockState(4);
  const input = stateToManualInput(current);

  input.useCustomCells = true;
  input.cellVoltages = ['3.320', '3.330', '3.450', '3.325'];

  const result = parseAndValidateManualInput(input, current, params);
  assert.equal(result.valid, true);
  assert.ok(result.nextState);
  assert.equal(result.nextState.voltage, 13.425);
  assert.equal(result.nextState.balancingCells?.[2], true); // 3.450V >= 3.40V start and delta > 15mV
});

test('parseAndApplySingleCellVoltage updates single cell and triggers COVP if over threshold', () => {
  const params = getPresetParameters('LiFePO4', 16);
  const current = makeMockState(16);

  const bad = parseAndApplySingleCellVoltage(0, '', current, params);
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.cellVoltage);

  const trip = parseAndApplySingleCellVoltage(2, '3.700', current, params);
  assert.equal(trip.valid, true);
  assert.ok(trip.nextState);
  assert.equal(trip.nextState.cellVoltages?.[2], 3.7);
  assert.equal(trip.nextState.autoCutCharge, true);
  assert.equal(trip.nextState.chargeMosOn, false);
  assert.ok(trip.nextState.activeAlarms?.some((a) => a.id === 'COVP'));
});

test('parseAndValidateManualInput supports 300V-900V EV car packs and high amperes', () => {
  // 800V 216S NMC EV Car Pack
  const params800 = getPresetParameters('Li-ion', 216, {
    totalCapacityAh: 150,
    chargeOverCurrentProtect: 500,
    dischargeOverCurrentProtect: 1000,
  });
  const current800 = makeMockState(216);
  const input800 = stateToManualInput(current800);

  input800.packVoltage = '840.00';
  input800.current = '-450.0';
  input800.soc = '72.0';

  const res = parseAndValidateManualInput(input800, current800, params800);
  assert.equal(res.valid, true);
  assert.ok(res.nextState);
  assert.equal(res.nextState.voltage, 840);
  assert.equal(res.nextState.current, -450);
  assert.equal(res.nextState.power, -378000); // 378 kW output
  assert.equal(res.nextState.activeAlarms?.length, 0);

  // 900V 240S EV pack with overcurrent trip (+600A > 500A CHG OCP)
  const params900 = getPresetParameters('Li-ion', 240, {
    totalCapacityAh: 150,
    chargeOverCurrentProtect: 500,
    dischargeOverCurrentProtect: 1200,
  });
  const current900 = makeMockState(240);
  const input900 = stateToManualInput(current900);
  input900.packVoltage = '900.00';
  input900.current = '600.0';

  const resTrip = parseAndValidateManualInput(input900, current900, params900);
  assert.equal(resTrip.valid, true);
  assert.ok(resTrip.nextState);
  assert.equal(resTrip.nextState.voltage, 900);
  assert.equal(resTrip.nextState.autoCutCharge, true);
  assert.equal(resTrip.nextState.chargeMosOn, false);
  assert.ok(resTrip.nextState.activeAlarms?.some((a) => a.id === 'COCP'));
});
