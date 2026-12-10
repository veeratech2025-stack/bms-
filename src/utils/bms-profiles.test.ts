import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALL_CHEMISTRIES,
  BMS_BRANDS,
  buildDeviceInfoForBrand,
  getBrandProfile,
} from './bms-profiles';
import {
  PACK_PRESETS,
  getNominalCellVoltage,
  getPresetParameters,
} from './bms-math';

test('BMS_BRANDS includes all 8 prominent BMS controller platforms', () => {
  const ids = BMS_BRANDS.map((b) => b.id);
  for (const required of ['daly', 'jk', 'jbd', 'ant', 'orion', 'rec', 'seplos', 'batrium']) {
    assert.ok(ids.includes(required as typeof ids[number]), `Missing brand ${required}`);
  }
  for (const brand of BMS_BRANDS) {
    assert.ok(brand.fullName.length > 0);
    assert.ok(brand.balancingSpec.length > 0);
    assert.ok(brand.maxCells >= brand.minCells);
  }
});

test('ALL_CHEMISTRIES covers all 6 battery chemistries with valid preset parameters', () => {
  assert.equal(ALL_CHEMISTRIES.length, 6);
  for (const chem of ALL_CHEMISTRIES) {
    const p = getPresetParameters(chem.id, 16);
    assert.equal(p.chemistry, chem.id);
    assert.ok(p.cellOverVoltageProtect > p.cellOverVoltageRelease);
    assert.ok(p.cellUnderVoltageProtect < p.cellUnderVoltageRelease);
    assert.ok(getNominalCellVoltage(chem.id) > p.cellUnderVoltageProtect);
    assert.ok(getNominalCellVoltage(chem.id) < p.cellOverVoltageProtect);
  }
});

test('PACK_PRESETS covers EV Car (300V-900V), Solar ESS/BESS, Light EV, and UAV categories', () => {
  const categories = new Set(PACK_PRESETS.map((p) => p.category));
  assert.ok(categories.has('ev'));
  assert.ok(categories.has('ess'));
  assert.ok(categories.has('light_ev'));
  assert.ok(categories.has('uav'));

  // Verify every recommended brand exists
  for (const preset of PACK_PRESETS) {
    const brand = getBrandProfile(preset.recommendedBrandId);
    assert.equal(brand.id, preset.recommendedBrandId);
  }
});

test('buildDeviceInfoForBrand produces authentic HV EV and storage device profiles', () => {
  const orionEv = buildDeviceInfoForBrand('orion', {
    chemistry: 'Li-ion',
    cellCount: 216,
    capacityAh: 150,
    voltage: 800,
    dischargeOcpA: 1000,
  });
  assert.equal(orionEv.brandId, 'orion');
  assert.equal(orionEv.switchArchitecture, 'HV Contactor');
  assert.equal(orionEv.topology, 'Master-Slave Modular');
  assert.equal(orionEv.protocol, 'Dual CAN / OBD-II');
  assert.ok(orionEv.name.includes('ORION-HV-800V-216S'));

  const jkEss = buildDeviceInfoForBrand('jk', {
    chemistry: 'Na-ion',
    cellCount: 16,
    capacityAh: 100,
    voltage: 48,
    dischargeOcpA: 150,
  });
  assert.equal(jkEss.brandId, 'jk');
  assert.equal(jkEss.switchArchitecture, 'MOSFET');
  assert.ok(jkEss.balancingSpec.includes('2.0A'));
});
