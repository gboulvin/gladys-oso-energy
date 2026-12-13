import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as oso from '../src/oso.js';
import { CONFIG, RAW_HEATER, fakeCloud } from './helpers.js';

test('parseHeater normalizes a cloud device', () => {
  const heater = oso.parseHeater(RAW_HEATER);
  assert.deepEqual(
    { id: heater.id, online: heater.online, on: heater.on, boost: heater.boost },
    { id: 'abc-123', online: true, on: true, boost: false },
  );
  assert.equal(heater.temperature, 61.5);
  assert.equal(heater.target, 65);
  assert.equal(heater.powerKw, 2.1);
  assert.equal(heater.hotWater40, 180);
});

test('parseHeater tolerates a sparse device', () => {
  const heater = oso.parseHeater({ deviceId: 'x' });
  assert.equal(heater.online, false);
  assert.equal(heater.name, 'Water heater');
  assert.equal(heater.min, oso.DEFAULT_MIN_TEMPERATURE);
  assert.equal(heater.max, oso.DEFAULT_MAX_TEMPERATURE);
  assert.equal(heater.temperature, null);
});

test('requests carry the subscription key in the header', async (t) => {
  const cloud = fakeCloud(t);
  await oso.listHeaters(CONFIG);
  assert.equal(cloud.calls[0].method, 'GET');
  assert.ok(cloud.calls[0].path.endsWith('/Device/All'));
  assert.equal(cloud.calls[0].headers['Ocp-Apim-Subscription-Key'], 'secret-key');
});

test('commands hit the same endpoints as the Home Assistant integration', async (t) => {
  const cloud = fakeCloud(t);
  await oso.turnOn(CONFIG, 'abc-123', true);
  await oso.turnOff(CONFIG, 'abc-123', false);
  await oso.setTargetTemperature(CONFIG, 'abc-123', 54.6);
  await oso.enableAwayMode(CONFIG, 'abc-123', 3);
  await oso.disableAwayMode(CONFIG, 'abc-123');
  const [on, off, profile, away, back] = cloud.calls;
  assert.equal(on.method, 'POST');
  assert.match(on.path, /\/Device\/abc-123\/TurnOn\?fullUtilizationParam=true$/);
  assert.match(off.path, /\/TurnOff\?fullUtilizationParam=false$/);
  assert.equal(profile.method, 'PUT');
  assert.deepEqual(profile.body, { hours: Array(24).fill(55) });
  assert.equal(away.method, 'POST');
  assert.match(away.path, /\/HolidayMode\/\d{4}-.*Z\/\d{4}-.*Z$/);
  assert.equal(back.method, 'DELETE');
});

test('a refused key and an HTTP error surface as OsoError without the key', async (t) => {
  const cloud = fakeCloud(t);
  cloud.status = 401;
  await assert.rejects(oso.listHeaters(CONFIG), (err) => {
    assert.equal(err.status, 401);
    assert.ok(!err.message.includes('secret-key'));
    return true;
  });
  cloud.status = 500;
  await assert.rejects(oso.listHeaters(CONFIG), /HTTP 500/);
});

test('no request is made without a subscription key', async (t) => {
  const cloud = fakeCloud(t);
  await assert.rejects(oso.listHeaters({ api_key: '' }), /No OSO Energy subscription key/);
  assert.equal(cloud.calls.length, 0);
});

test('a network failure is an OsoError', async (t) => {
  fakeCloud(t);
  globalThis.fetch.mock.mockImplementation(async () => {
    throw new Error('offline');
  });
  await assert.rejects(oso.listHeaters(CONFIG), /unreachable/);
});
