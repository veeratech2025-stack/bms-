import test from 'node:test';
import assert from 'node:assert/strict';
import {
  USB_BENCH_PROFILES,
  bytesToHex,
  decodeBmsHandshakeFrame,
  encodeBmsVerificationFrame,
  identifyUsbChip,
  inferChemistryFromCellVoltage,
  parseHexFrameInput,
  runUsbBenchProbe,
  usbResultToResolvedBattery,
} from './usb-bms';

test('identifyUsbChip detects common BMS USB-UART, USB-RS485, and USB-CAN adapters', () => {
  assert.equal(identifyUsbChip(0x1a86, 0x7523).transport, 'USB-UART');
  assert.equal(identifyUsbChip(0x0403, 0x6001).transport, 'USB-RS485');
  assert.equal(identifyUsbChip(0x0c72, 0x000c).transport, 'USB-CAN');
  assert.match(identifyUsbChip(0x1234, 0x5678).chipset, /1234/);
});

test('encodeBmsVerificationFrame and decodeBmsHandshakeFrame verify BMS type, chemistry, and series count', () => {
  const frame = encodeBmsVerificationFrame({
    brandId: 'orion',
    chemistry: 'Li-ion',
    cellCount: 216,
    capacityAh: 150,
    chargeOcpA: 500,
    dischargeOcpA: 1000,
  });

  assert.equal(frame.length, 13);

  const decoded = decodeBmsHandshakeFrame(
    frame,
    {
      portLabel: 'PCAN-USB0',
      chipset: 'PEAK PCAN-USB CAN 2.0B',
      baudRate: 500000,
      transport: 'USB-CAN',
    },
    'web-serial'
  );

  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.result.brandId, 'orion');
    assert.equal(decoded.result.chemistry, 'Li-ion');
    assert.equal(decoded.result.cellCount, 216);
    assert.equal(decoded.result.capacityAh, 150);
    assert.equal(decoded.result.dischargeOcpA, 1000);
    assert.equal(decoded.result.checksumValid, true);
  }
});

test('decodeBmsHandshakeFrame rejects corrupted checksums and unknown headers', () => {
  const frame = encodeBmsVerificationFrame({
    brandId: 'daly',
    chemistry: 'LiFePO4',
    cellCount: 16,
    capacityAh: 100,
    chargeOcpA: 60,
    dischargeOcpA: 120,
  });

  // Corrupt checksum byte
  const badChecksum = new Uint8Array(frame);
  badChecksum[12] = (badChecksum[12] + 1) & 0xff;
  const r1 = decodeBmsHandshakeFrame(badChecksum, {
    portLabel: 'COM3',
    chipset: 'CH340',
    baudRate: 9600,
    transport: 'USB-UART',
  });
  assert.equal(r1.ok, false);

  // Unknown protocol header
  const unknownHeader = new Uint8Array(frame);
  unknownHeader[0] = 0xfe;
  unknownHeader[1] = 0xed;
  const r2 = decodeBmsHandshakeFrame(unknownHeader, {
    portLabel: 'COM3',
    chipset: 'CH340',
    baudRate: 9600,
    transport: 'USB-UART',
  });
  assert.equal(r2.ok, false);
});

test('decodeBmsHandshakeFrame parses native Daly 0xA5 0x01 0x90 response frame', () => {
  // 53.3V pack = 533 (0x0215) -> 16S LiFePO4
  const nativeDaly = new Uint8Array([0xa5, 0x01, 0x90, 0x08, 0x02, 0x15, 0x00, 0x00, 0x75, 0x30, 0x03, 0x4d, 0x00]);
  let sum = 0;
  for (let i = 0; i < 12; i++) sum = (sum + nativeDaly[i]) & 0xff;
  nativeDaly[12] = sum;

  const decoded = decodeBmsHandshakeFrame(nativeDaly, {
    portLabel: 'COM3',
    chipset: 'CH340',
    baudRate: 9600,
    transport: 'USB-UART',
  });
  assert.equal(decoded.ok, true);
  if (decoded.ok) {
    assert.equal(decoded.result.brandId, 'daly');
    assert.equal(decoded.result.cellCount, 16);
    assert.equal(decoded.result.chemistry, 'LiFePO4');
    assert.equal(decoded.result.measuredVoltageV, 53.3);
  }
});

test('parseHexFrameInput parses space-separated hex strings and rejects invalid input', () => {
  const frame = encodeBmsVerificationFrame({
    brandId: 'jk',
    chemistry: 'Na-ion',
    cellCount: 16,
    capacityAh: 100,
    chargeOcpA: 80,
    dischargeOcpA: 150,
  });
  const hex = bytesToHex(frame);
  const parsed = parseHexFrameInput(hex);
  assert.ok(parsed);
  assert.deepEqual(Array.from(parsed!), Array.from(frame));
  assert.equal(parseHexFrameInput('ZZ 12'), null);
});

test('all 8 USB bench probe profiles decode cleanly and map to ResolvedBatteryConfig', () => {
  assert.equal(USB_BENCH_PROFILES.length, 8);
  for (const profile of USB_BENCH_PROFILES) {
    const res = runUsbBenchProbe(profile.id);
    assert.equal(res.ok, true, `Profile ${profile.id} should verify cleanly`);
    assert.ok(res.result);
    assert.equal(res.result!.brandId, profile.brandId);
    assert.equal(res.result!.chemistry, profile.chemistry);
    assert.equal(res.result!.cellCount, profile.cellCount);

    const resolved = usbResultToResolvedBattery(res.result!);
    assert.equal(resolved.cellCount, profile.cellCount);
    assert.equal(resolved.chemistry, profile.chemistry);
    assert.equal(resolved.protocol, profile.transport);
  }
});

test('inferChemistryFromCellVoltage classifies LTO, Na-ion, LiFePO4, Li-ion, and Solid-State', () => {
  assert.equal(inferChemistryFromCellVoltage(2.4), 'LTO');
  assert.equal(inferChemistryFromCellVoltage(3.0), 'Na-ion');
  assert.equal(inferChemistryFromCellVoltage(3.32), 'LiFePO4');
  assert.equal(inferChemistryFromCellVoltage(3.72), 'Li-ion');
  assert.equal(inferChemistryFromCellVoltage(3.85), 'Solid-State');
});
