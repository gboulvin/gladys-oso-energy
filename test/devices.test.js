import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices, createPoller, waterHeater } from '../src/devices/index.js';
import { CONFIG, RAW_HEATER, fakeCloud } from './helpers.js';

const featureIdOf = (gladys, key) => gladys.externalIds('water-heater', 'abc-123').feature(key);

test('discovery publishes one device per heater, accepted by Gladys', async (t) => {
  fakeCloud(t, [RAW_HEATER, { ...RAW_HEATER, deviceId: 'def-456', deviceName: 'Attic' }]);
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, CONFIG);
  // The SDK fake checks the payload like the host API does.
  await gladys.publishDiscoveredDevices(devices);
  assert.equal(gladys.fake.discoveredDevices.length, 2);
  assert.equal(new Set(devices.map((d) => d.external_id)).size, 2, 'unique external ids');
});

test('every feature carries the columns Gladys needs to create it', async (t) => {
  fakeCloud(t);
  const [device] = await buildDiscoveredDevices(createFakeGladys(), CONFIG);
  for (const feature of device.features) {
    const where = `${device.name} / ${feature.name}`;
    assert.ok(feature.name.length > 0, `${where}: name`);
    assert.ok(Number.isFinite(feature.min), `${where}: min`);
    assert.ok(Number.isFinite(feature.max), `${where}: max`);
    assert.ok(feature.min <= feature.max, `${where}: min <= max`);
    assert.equal(typeof feature.read_only, 'boolean', `${where}: read_only`);
    assert.equal(typeof feature.has_feedback, 'boolean', `${where}: has_feedback`);
  }
});

test('the device is polled every minute, with should_poll for older cores', async (t) => {
  fakeCloud(t);
  const [device] = await buildDiscoveredDevices(createFakeGladys(), CONFIG);
  assert.equal(device.poll_frequency, DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
  assert.equal(device.should_poll, true);
});

test('a poll publishes every state of the heater', async (t) => {
  fakeCloud(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, CONFIG);
  assert.equal(await waterHeater.pollHeater(gladys, device, CONFIG), true);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'temperature')), 61.5);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'target-temperature')), 65);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'power')), 2.1);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'on-off')), 1);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'boost')), 0);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'heating')), 1);
  assert.equal(gladys.fake.lastState(featureIdOf(gladys, 'hot-water-40')), 180);
});

test('several heaters share one cloud request per poll', async (t) => {
  const cloud = fakeCloud(t, [RAW_HEATER, { ...RAW_HEATER, deviceId: 'def-456' }]);
  const gladys = createFakeGladys();
  const devices = await buildDiscoveredDevices(gladys, CONFIG);
  cloud.calls.length = 0;
  waterHeater.resetHeatersCache();
  for (const device of devices) {
    await waterHeater.pollHeater(gladys, device, CONFIG);
  }
  assert.equal(cloud.calls.length, 1);
});

test('a heater missing from the account is skipped, not fatal', async (t) => {
  fakeCloud(t, []);
  const gladys = createFakeGladys();
  const device = { external_id: waterHeater.deviceExternalId(gladys, 'gone') };
  assert.equal(await waterHeater.pollHeater(gladys, device, CONFIG), false);
});

test('the poller reads at the refresh interval of the config', async (t) => {
  t.mock.timers.enable({ apis: ['Date'] });
  fakeCloud(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, CONFIG);
  const pollDevice = createPoller();
  const everyFiveMinutes = { ...CONFIG, poll_frequency: 300 };
  assert.equal(await pollDevice(gladys, device, everyFiveMinutes), true);
  for (let minute = 1; minute < 5; minute += 1) {
    t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES);
    assert.equal(await pollDevice(gladys, device, everyFiveMinutes), false);
  }
  t.mock.timers.tick(DEVICE_POLL_FREQUENCIES.EVERY_MINUTES - 50);
  assert.equal(await pollDevice(gladys, device, everyFiveMinutes), true);
});

test('the poller retries a failed read at the next poll', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, CONFIG);
  const pollDevice = createPoller();
  cloud.status = 500;
  waterHeater.resetHeatersCache();
  await assert.rejects(pollDevice(gladys, device, CONFIG), /HTTP 500/);
  cloud.status = 200;
  assert.equal(await pollDevice(gladys, device, CONFIG), true);
});

test('the poller ignores a device of another type', async (t) => {
  fakeCloud(t);
  assert.equal(
    await createPoller()(createFakeGladys(), { external_id: 'does-not-exist' }, CONFIG),
    false,
  );
});

test('commands call the cloud then publish the real outcome', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, CONFIG);
  const feature = (key) => ({ external_id: featureIdOf(gladys, key) });
  const send = (key, value) =>
    waterHeater.onSetValue(gladys, { device, feature: feature(key), value, config: CONFIG });

  await send('on-off', 1);
  await send('on-off', 0);
  await send('boost', 1);
  await send('boost', 0);
  await send('target-temperature', 58);
  await send('away', 1);
  await send('away', 0);
  const writes = cloud.calls.filter((c) => !c.path.endsWith('/Device/All'));
  assert.deepEqual(
    writes.map((c) => c.method),
    ['POST', 'POST', 'POST', 'POST', 'PUT', 'POST', 'DELETE'],
  );
  assert.match(writes[2].path, /TurnOn\?fullUtilizationParam=true/);
  assert.match(writes[3].path, /TurnOn\?fullUtilizationParam=false/);
  assert.deepEqual(writes[4].body, { hours: Array(24).fill(58) });
  assert.ok(gladys.fake.states.length > 0, 'states re-read after the commands');
});

test('a read-only feature refuses a command', async (t) => {
  fakeCloud(t);
  const gladys = createFakeGladys();
  const [device] = await buildDiscoveredDevices(gladys, CONFIG);
  await assert.rejects(
    waterHeater.onSetValue(gladys, {
      device,
      feature: { external_id: featureIdOf(gladys, 'temperature') },
      value: 1,
      config: CONFIG,
    }),
    /read-only/,
  );
});
