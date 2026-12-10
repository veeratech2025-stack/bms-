import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialHomeSetupSelection,
  shouldAutoStartWorkspace,
  validateHomeSetup,
} from './home-setup';

test('initial home setup starts completely unselected and blocks proceeding', () => {
  const initial = createInitialHomeSetupSelection();
  const result = validateHomeSetup(initial);

  assert.equal(initial.brandId, null);
  assert.equal(initial.presetId, null);
  assert.equal(result.canProceed, false);
  assert.equal(result.hasBrand, false);
  assert.equal(result.hasValidBattery, false);
  assert.equal(result.missingSteps.length, 2);
});

test('selecting only BMS brand without battery config keeps proceed locked', () => {
  const selection = createInitialHomeSetupSelection();
  selection.brandId = 'orion';
  const result = validateHomeSetup(selection);

  assert.equal(result.hasBrand, true);
  assert.equal(result.hasValidBattery, false);
  assert.equal(result.canProceed, false);
  assert.equal(result.missingSteps.length, 1);
  assert.match(result.missingSteps[0], /battery pack/i);
});

test('selecting only battery pack without BMS brand keeps proceed locked', () => {
  const selection = createInitialHomeSetupSelection();
  selection.presetId = 'ev-800v-216s-nmc';
  const result = validateHomeSetup(selection);

  assert.equal(result.hasBrand, false);
  assert.equal(result.hasValidBattery, true);
  assert.equal(result.canProceed, false);
  assert.equal(result.missingSteps.length, 1);
  assert.match(result.missingSteps[0], /BMS controller/i);
});

test('selecting both BMS brand and preset battery unlocks proceed with resolved config', () => {
  const selection = createInitialHomeSetupSelection();
  selection.brandId = 'orion';
  selection.presetId = 'ev-800v-216s-nmc';
  const result = validateHomeSetup(selection);

  assert.equal(result.canProceed, true);
  assert.equal(result.missingSteps.length, 0);
  assert.equal(result.resolvedBrand?.id, 'orion');
  assert.equal(result.resolvedBattery?.cellCount, 216);
  assert.equal(result.resolvedBattery?.nominalVoltageV, 800);
  assert.equal(result.compatibilityNote, null);
});

test('custom manual battery builder enforces all fields and computes voltage/kWh', () => {
  const selection = createInitialHomeSetupSelection();
  selection.brandId = 'batrium';
  selection.batteryMode = 'custom';

  const emptyResult = validateHomeSetup(selection);
  assert.equal(emptyResult.canProceed, false);
  assert.ok(emptyResult.fieldErrors.chemistry);
  assert.ok(emptyResult.fieldErrors.cellCount);
  assert.ok(emptyResult.fieldErrors.capacityAh);
  assert.ok(emptyResult.fieldErrors.chargeOcpA);
  assert.ok(emptyResult.fieldErrors.dischargeOcpA);

  selection.customConfig = {
    chemistry: 'Li-ion',
    cellCount: '120',
    capacityAh: '180',
    chargeOcpA: '300',
    dischargeOcpA: '700',
  };
  const validResult = validateHomeSetup(selection);
  assert.equal(validResult.canProceed, true);
  assert.equal(validResult.resolvedBattery?.mode, 'custom');
  assert.equal(validResult.resolvedBattery?.cellCount, 120);
  assert.equal(validResult.resolvedBattery?.nominalVoltageV, 446.4);
  assert.equal(validResult.resolvedBattery?.energyKwh, 80.35);
});

test('custom manual battery builder rejects out-of-range series count and non-integers', () => {
  const selection = createInitialHomeSetupSelection();
  selection.brandId = 'jk';
  selection.batteryMode = 'custom';
  selection.customConfig = {
    chemistry: 'LiFePO4',
    cellCount: '16.5',
    capacityAh: '5000',
    chargeOcpA: '0',
    dischargeOcpA: '3000',
  };

  const result = validateHomeSetup(selection);
  assert.equal(result.canProceed, false);
  assert.ok(result.fieldErrors.cellCount);
  assert.ok(result.fieldErrors.capacityAh);
  assert.ok(result.fieldErrors.chargeOcpA);
  assert.ok(result.fieldErrors.dischargeOcpA);
});

test('emits advisory compatibility note when preset string count exceeds standard BMS maxCells', () => {
  const selection = createInitialHomeSetupSelection();
  selection.brandId = 'jk'; // maxCells = 24
  selection.presetId = 'ev-400v-108s-nmc'; // 108S
  const result = validateHomeSetup(selection);

  assert.equal(result.canProceed, true);
  assert.ok(result.compatibilityNote);
  assert.match(result.compatibilityNote!, /JK BMS/);
});

test('shouldAutoStartWorkspace only returns true when autostart=1 query flag is present', () => {
  assert.equal(shouldAutoStartWorkspace(''), false);
  assert.equal(shouldAutoStartWorkspace('?autostart=0'), false);
  assert.equal(shouldAutoStartWorkspace('?autostart=1'), true);
  assert.equal(shouldAutoStartWorkspace('?mode=test&autostart=1'), true);
});
