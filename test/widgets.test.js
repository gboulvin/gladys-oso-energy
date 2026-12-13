import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateWidgetContent } from '@gladysassistant/integration-sdk';
import { createFakeGladys } from '@gladysassistant/integration-sdk/testing';
import { buildDiscoveredDevices } from '../src/devices/index.js';
import { HEATER_STATUS_WIDGET, WIDGETS, refreshWidgets } from '../src/widgets.js';
import { CONFIG, fakeCloud } from './helpers.js';

const widget = WIDGETS[HEATER_STATUS_WIDGET];
const getContent = (gladys) =>
  widget.get(gladys, { settings: {}, language: 'en', units: 'metric', config: CONFIG });

test('the heater_status content is rendered exactly as sent', async (t) => {
  fakeCloud(t);
  assert.deepEqual(validateWidgetContent(await getContent(createFakeGladys())), []);
});

test('the live tiles reference features the integration publishes', async (t) => {
  fakeCloud(t);
  const gladys = createFakeGladys();
  const featureIds = new Set(
    (await buildDiscoveredDevices(gladys, CONFIG)).flatMap((d) =>
      d.features.map((f) => f.external_id),
    ),
  );
  const tiles = (await getContent(gladys)).components.filter((c) => c.device_feature);
  assert.ok(tiles.length > 0);
  for (const tile of tiles) {
    assert.ok(featureIds.has(tile.device_feature), `unknown feature ${tile.device_feature}`);
  }
});

test('every button is handled, drives the cloud and answers a short toast', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  const buttons = (await getContent(gladys)).components.filter((c) => c.type === 'button');
  assert.equal(buttons.length, 2);
  for (const { action } of buttons) {
    const message = await widget.action(gladys, {
      actionKey: action.key,
      params: action.params,
      settings: {},
      config: CONFIG,
    });
    assert.ok(message.en && message.fr && message.de && message.es);
    assert.ok(message.en.length <= 200);
  }
  const turnOns = cloud.calls.filter((c) => c.path.includes('TurnOn'));
  assert.match(turnOns[0].path, /=true$/);
  assert.match(turnOns[1].path, /=false$/);
});

test('an unknown widget action fails, so the user sees the error', async (t) => {
  fakeCloud(t);
  const gladys = createFakeGladys();
  const device = gladys.externalIds('water-heater', 'abc-123').device;
  await assert.rejects(
    widget.action(gladys, { actionKey: 'nope', params: { device }, settings: {}, config: CONFIG }),
    /Unknown widget action/,
  );
  await assert.rejects(
    widget.action(gladys, {
      actionKey: 'boost_on',
      params: { device: 'ext:other:x:1' },
      settings: {},
      config: CONFIG,
    }),
    /Unknown water heater/,
  );
});

test('an empty account shows a hint instead of nothing', async (t) => {
  fakeCloud(t, []);
  const content = await getContent(createFakeGladys());
  assert.deepEqual(validateWidgetContent(content), []);
  assert.equal(content.components[0].type, 'text');
});

test('the widget falls back on the last heaters when the cloud fails', async (t) => {
  const cloud = fakeCloud(t);
  const gladys = createFakeGladys();
  await getContent(gladys);
  cloud.status = 500;
  // Expire the cache so the read hits the failing cloud.
  t.mock.timers.enable({ apis: ['Date'] });
  t.mock.timers.tick(60_000);
  const content = await getContent(gladys);
  assert.ok(content.components.some((c) => c.type === 'button'));
});

test('refreshWidgets nudges every widget', () => {
  const fresh = createFakeGladys();
  refreshWidgets(fresh);
  assert.deepEqual(fresh.fake.widgetRefreshes, Object.keys(WIDGETS));
});
