import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { waterHeater } from '../src/devices/index.js';
import { SCENE_ACTIONS } from '../src/scenes.js';
import { CONFIG, RAW_HEATER, fakeCloud } from './helpers.js';

const manifest = JSON.parse(
  await readFile(new URL('../gladys-assistant-integration.json', import.meta.url), 'utf8'),
);
const declarationOf = (list, key) => manifest[list].find((entry) => entry.key === key);
const keysOf = (list) => (list ?? []).map((entry) => entry.key);

const heaterIn = (gladys) => waterHeater.deviceExternalId(gladys, 'abc-123');

// Let a poll publish, change the cloud, poll again.
async function pollTwice(t, change) {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const device = { external_id: heaterIn(gladys) };
  await waterHeater.pollHeater(gladys, device, CONFIG);
  assert.equal(gladys.fake.sceneEvents.length, 0, 'the first reading is only a baseline');
  change(cloud.devices[0]);
  waterHeater.resetHeatersCache();
  await waterHeater.pollHeater(gladys, device, CONFIG);
  return gladys;
}

function assertDeclared(trigger, data) {
  const declaration = declarationOf('scene_triggers', trigger);
  const declared = [...keysOf(declaration.fields), ...keysOf(declaration.variables)];
  for (const [key, value] of Object.entries(data)) {
    assert.ok(declared.includes(key), `data.${key} is not declared, the core would drop it`);
    assert.ok(value === null || typeof value !== 'object', `data.${key} must be a primitive`);
  }
  return declaration;
}

test('heater_connection_changed fires when the heater goes offline', async (t) => {
  const gladys = await pollTwice(t, (raw) => {
    raw.connectionState.connectionState = 'Disconnected';
  });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, 'heater_connection_changed');
  assert.equal(data.device, heaterIn(gladys));
  assert.equal(data.online, false);
  const declaration = assertDeclared(key, data);
  const options = declaration.fields.find((f) => f.key === 'state').options.map((o) => o.value);
  assert.ok(options.includes(data.state), 'state is one of the filter options');
});

test('heater_boost_changed fires when the boost starts', async (t) => {
  const gladys = await pollTwice(t, (raw) => {
    raw.isInExtraEnergy = true;
  });
  assert.equal(gladys.fake.sceneEvents.length, 1);
  const [{ key, data }] = gladys.fake.sceneEvents;
  assert.equal(key, 'heater_boost_changed');
  assert.equal(data.boost, true);
  const declaration = assertDeclared(key, data);
  const options = declaration.fields.find((f) => f.key === 'state').options.map((o) => o.value);
  assert.ok(options.includes(data.state));
});

test('an unchanged heater fires nothing', async (t) => {
  const gladys = await pollTwice(t, () => {});
  assert.equal(gladys.fake.sceneEvents.length, 0);
});

function assertOutputsDeclared(key, outputs) {
  const declared = keysOf(declarationOf('scene_actions', key).outputs);
  for (const name of Object.keys(outputs)) {
    assert.ok(declared.includes(name), `output "${name}" is not declared`);
  }
}

test('set_target_temperature sets the profile and returns its output', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.set_target_temperature(gladys, {
    fields: { device: heaterIn(gladys), temperature: 60 },
    config: CONFIG,
  });
  assert.deepEqual(outputs, { temperature: 60 });
  assertOutputsDeclared('set_target_temperature', outputs);
  assert.deepEqual(cloud.calls.find((c) => c.method === 'PUT').body, { hours: Array(24).fill(60) });
});

test('set_boost starts and stops the boost', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const on = await SCENE_ACTIONS.set_boost(gladys, {
    fields: { device: heaterIn(gladys), boost: 'on' },
    config: CONFIG,
  });
  const off = await SCENE_ACTIONS.set_boost(gladys, {
    fields: { device: heaterIn(gladys), boost: 'off' },
    config: CONFIG,
  });
  assert.deepEqual([on, off], [{ boost: true }, { boost: false }]);
  assertOutputsDeclared('set_boost', on);
  const posts = cloud.calls.filter((c) => c.path.includes('TurnOn'));
  assert.match(posts[0].path, /=true$/);
  assert.match(posts[1].path, /=false$/);
});

test('set_away_mode enables then disables the away mode', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const on = await SCENE_ACTIONS.set_away_mode(gladys, {
    fields: { device: heaterIn(gladys), away: 'on', days: 7 },
    config: CONFIG,
  });
  const off = await SCENE_ACTIONS.set_away_mode(gladys, {
    fields: { device: heaterIn(gladys), away: 'off' },
    config: CONFIG,
  });
  assert.deepEqual([on, off], [{ away: true }, { away: false }]);
  assertOutputsDeclared('set_away_mode', on);
  assert.ok(cloud.calls.some((c) => c.path.includes('/HolidayMode/')));
  assert.ok(cloud.calls.some((c) => c.method === 'DELETE'));
});

test('refresh_heaters re-reads the cloud and counts the heaters', async (t) => {
  fakeCloud(t, [RAW_HEATER, { ...RAW_HEATER, deviceId: 'def-456' }]);
  const gladys = createFakeGladys();
  const outputs = await SCENE_ACTIONS.refresh_heaters(gladys, { fields: {}, config: CONFIG });
  assert.deepEqual(outputs, { count: 2 });
  assertOutputsDeclared('refresh_heaters', outputs);
});

test('a scene action on a foreign device fails, so the scene logs it', async (t) => {
  fakeCloud(t);
  await assert.rejects(
    SCENE_ACTIONS.set_boost(createFakeGladys(), {
      fields: { device: 'ext:other:light:1', boost: 'on' },
      config: CONFIG,
    }),
    /Not an OSO Energy water heater/,
  );
});

test('a non-numeric temperature fails the action', async (t) => {
  fakeCloud(t);
  const gladys = createFakeGladys();
  await assert.rejects(
    SCENE_ACTIONS.set_target_temperature(gladys, {
      fields: { device: heaterIn(gladys), temperature: 'hot' },
      config: CONFIG,
    }),
    /must be a number/,
  );
});
