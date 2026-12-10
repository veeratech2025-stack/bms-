import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeCellStats,
  getDeltaSeverity,
  estimateTimeToFullOrEmpty,
  evaluateProtections,
  validateBMSParams,
  getPresetParameters,
  estimateLiFePO4Soc,
  PACK_PRESETS
} from './bms-math';

test('PACK_PRESETS covers 300V to 900V EV car battery packs with high-ampere limits', () => {
  const evPacks = PACK_PRESETS.filter((p) => p.category === 'ev');
  assert.ok(evPacks.length >= 6, 'Should include multiple EV car battery pack presets');
  assert.ok(evPacks.some((p) => p.nominalVoltage === 300), 'Should include 300V EV pack');
  assert.ok(evPacks.some((p) => p.nominalVoltage === 400), 'Should include 400V EV pack');
  assert.ok(evPacks.some((p) => p.nominalVoltage === 600), 'Should include 600V EV pack');
  assert.ok(evPacks.some((p) => p.nominalVoltage === 800), 'Should include 800V EV pack');
  assert.ok(evPacks.some((p) => p.nominalVoltage === 900), 'Should include 900V EV pack');

  for (const pack of evPacks) {
    const params = getPresetParameters(pack.chemistry, pack.cellCount, {
      totalCapacityAh: pack.capacityAh,
      chargeOverCurrentProtect: pack.chargeOcpA,
      dischargeOverCurrentProtect: pack.dischargeOcpA,
    });
    const check = validateBMSParams(params);
    assert.equal(check.valid, true, `Preset ${pack.label} should pass validation`);
    assert.ok(params.packOverVoltageProtect > pack.nominalVoltage);
    assert.ok(params.dischargeOverCurrentProtect >= 450);
  }
});

test('computeCellStats correctly identifies min, max, indices and delta', () => {
  const cells = [3.330, 3.332, 3.325, 3.345, 3.320, 3.331];
  const stats = computeCellStats(cells);

  assert.equal(stats.minVoltage, 3.320);
  assert.equal(stats.maxVoltage, 3.345);
  assert.equal(stats.minIndex, 4);
  assert.equal(stats.maxIndex, 3);
  assert.equal(stats.deltaVoltage, 0.025);
  assert.equal(stats.deltaMilliVolts, 25);
  assert.equal(stats.totalVoltage, 19.983);
});

test('getDeltaSeverity categorizes cell delta appropriately', () => {
  assert.equal(getDeltaSeverity(12), 'good');
  assert.equal(getDeltaSeverity(30), 'good');
  assert.equal(getDeltaSeverity(45), 'warning');
  assert.equal(getDeltaSeverity(75), 'warning');
  assert.equal(getDeltaSeverity(92), 'critical');
});

test('estimateTimeToFullOrEmpty calculates charging and discharging durations', () => {
  // Idle
  const idle = estimateTimeToFullOrEmpty(50, 100, 0.05);
  assert.equal(idle.isIdle, true);
  assert.equal(idle.formatted, 'Standby / Idle');

  // Charging 20A with 50Ah remaining out of 100Ah -> 50Ah needed / 20A = 2.5 hours = 2h 30m
  const chg = estimateTimeToFullOrEmpty(50, 100, 20);
  assert.equal(chg.isCharging, true);
  assert.equal(chg.formatted, '2h 30m to Full');
  assert.equal(chg.seconds, 9000);

  // Discharging -25A with 50Ah remaining -> 50Ah / 25A = 2.0 hours = 2h 00m
  const dsg = estimateTimeToFullOrEmpty(50, 100, -25);
  assert.equal(dsg.isCharging, false);
  assert.equal(dsg.formatted, '2h 00m to Empty');
  assert.equal(dsg.seconds, 7200);
});

test('evaluateProtections detects cell overvoltage (COVP)', () => {
  const params = getPresetParameters('LiFePO4', 4);
  const state = {
    cellVoltages: [3.33, 3.34, 3.68, 3.32], // cell 3 is 3.68V >= 3.65V
    voltage: 13.67,
    current: 15,
    temperatures: { t1Mos: 35, t2Battery1: 25, t3Battery2: 24, t4Ambient: 22 },
    chargeMosOn: true,
    dischargeMosOn: true,
  };

  const alarms = evaluateProtections(state, params);
  const covp = alarms.find((a) => a.id === 'COVP');
  assert.ok(covp, 'Should trigger COVP');
  assert.equal(covp?.severity, 'critical');
});

test('evaluateProtections detects cell undervoltage (CUVP)', () => {
  const params = getPresetParameters('LiFePO4', 4);
  const state = {
    cellVoltages: [3.20, 2.45, 3.19, 3.22], // cell 2 is 2.45V <= 2.50V
    voltage: 12.06,
    current: -10,
    temperatures: { t1Mos: 35, t2Battery1: 25, t3Battery2: 24, t4Ambient: 22 },
    chargeMosOn: true,
    dischargeMosOn: true,
  };

  const alarms = evaluateProtections(state, params);
  const cuvp = alarms.find((a) => a.id === 'CUVP');
  assert.ok(cuvp, 'Should trigger CUVP');
});

test('evaluateProtections detects freeze charging protection', () => {
  const params = getPresetParameters('LiFePO4', 4);
  const state = {
    cellVoltages: [3.30, 3.30, 3.31, 3.30],
    voltage: 13.21,
    current: 10, // charging
    temperatures: { t1Mos: 20, t2Battery1: -2, t3Battery2: -1, t4Ambient: -5 }, // freezing
    chargeMosOn: true,
    dischargeMosOn: true,
  };

  const alarms = evaluateProtections(state, params);
  const freezeAlarm = alarms.find((a) => a.id === 'CHG_LTP');
  assert.ok(freezeAlarm, 'Must trigger low temp charge freeze protection');
});

test('validateBMSParams identifies invalid parameter bounds', () => {
  const invalid = validateBMSParams({
    cellCount: 1, // too few
    cellOverVoltageProtect: 3.40,
    cellOverVoltageRelease: 3.50, // release cannot be higher than protect
    chargeOverCurrentProtect: -5,
  });

  assert.equal(invalid.valid, false);
  assert.ok(invalid.errors.cellCount);
  assert.ok(invalid.errors.cellOverVoltageProtect);
  assert.ok(invalid.errors.chargeOverCurrentProtect);
});

test('estimateLiFePO4Soc estimates plausible percentages', () => {
  assert.equal(estimateLiFePO4Soc(3.50), 100);
  assert.equal(estimateLiFePO4Soc(3.35), 90);
  assert.equal(estimateLiFePO4Soc(3.29), 50);
  assert.equal(estimateLiFePO4Soc(2.50), 0);
});
