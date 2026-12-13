// -----------------------------------------------------------------------------
// Device type: OSO ENERGY WATER HEATER (cloud).
//
// One Gladys device per heater of the account. The platform id is the
// `deviceId` the OSO cloud gives: it is part of every external_id, forever.
// -----------------------------------------------------------------------------

import {
  createLogger,
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import * as oso from '../oso.js';

export const DEVICE_TYPE = 'water-heater';

const logger = createLogger({ name: DEVICE_TYPE });

// Feature keys are part of the external ids: never rename them.
export const FEATURE = {
  ON_OFF: 'on-off',
  TARGET_TEMPERATURE: 'target-temperature',
  BOOST: 'boost',
  AWAY: 'away',
  HEATING: 'heating',
  TEMPERATURE: 'temperature',
  POWER: 'power',
  MODE: 'mode',
  HOT_WATER_40: 'hot-water-40',
};

// Scene triggers fired by the poll (declared in the manifest `scene_triggers`).
export const CONNECTION_CHANGED_TRIGGER = 'heater_connection_changed';
export const BOOST_CHANGED_TRIGGER = 'heater_boost_changed';
export const SCENE_TRIGGER_KEYS = [CONNECTION_CHANGED_TRIGGER, BOOST_CHANGED_TRIGGER];

// Duration of the away mode switched on from a Gladys switch.
export const DEFAULT_AWAY_DAYS = 30;

// A poll of N heaters must cost ONE request: the heaters list is shared.
const CACHE_MS = 20_000;
let cache = { at: 0, promise: null, heaters: [] };

/** Forget the cached heaters (tests, and after every command). */
export function resetHeatersCache() {
  cache = { at: 0, promise: null, heaters: [] };
}

/** Heaters of the account, read at most once per CACHE_MS. */
export async function getHeaters(config, { force = false } = {}) {
  if (!force && cache.promise && Date.now() - cache.at < CACHE_MS) {
    return cache.promise;
  }
  const promise = oso.listHeaters(config);
  cache = { at: Date.now(), promise, heaters: cache.heaters };
  try {
    cache.heaters = await promise;
  } catch (err) {
    cache = { at: 0, promise: null, heaters: cache.heaters };
    throw err;
  }
  return promise;
}

/** Last heaters read (no request): for the dashboard widget. */
export function lastHeaters() {
  return cache.heaters;
}

// Last connection / boost seen per heater, to fire the triggers on changes.
const seen = new Map();

export function forgetSeen() {
  seen.clear();
}

/** external_id prefix shared by every device of this type. */
function devicePrefix(gladys) {
  return gladys.externalIds(DEVICE_TYPE, 'x').device.slice(0, -1);
}

/** Platform id (OSO deviceId) of a Gladys device, from its external_id. */
export function platformIdOf(gladys, device) {
  const prefix = devicePrefix(gladys);
  return device.external_id.startsWith(prefix) ? device.external_id.slice(prefix.length) : null;
}

export function deviceExternalId(gladys, heaterId) {
  return gladys.externalIds(DEVICE_TYPE, heaterId).device;
}

/** Discovery payload of one heater. */
export function buildDevice(gladys, heater) {
  const ids = gladys.externalIds(DEVICE_TYPE, heater.id);
  const binary = { min: 0, max: 1 };
  const noRange = { min: 0, max: 0 };
  return {
    name: heater.name,
    external_id: ids.device,
    should_poll: true,
    poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
    features: [
      {
        name: 'Power',
        external_id: ids.feature(FEATURE.ON_OFF),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.BINARY,
        ...binary,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Target temperature',
        external_id: ids.feature(FEATURE.TARGET_TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.TARGET_TEMPERATURE,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: heater.min,
        max: heater.max,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Boost',
        external_id: ids.feature(FEATURE.BOOST),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.BOOST,
        ...binary,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Heating',
        external_id: ids.feature(FEATURE.HEATING),
        category: DEVICE_FEATURE_CATEGORIES.WATER_HEATER,
        type: DEVICE_FEATURE_TYPES.WATER_HEATER.HEATING,
        ...binary,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Away mode',
        external_id: ids.feature(FEATURE.AWAY),
        category: DEVICE_FEATURE_CATEGORIES.SWITCH,
        type: DEVICE_FEATURE_TYPES.SWITCH.BINARY,
        ...binary,
        read_only: false,
        has_feedback: true,
        keep_history: true,
      },
      {
        name: 'Water temperature',
        external_id: ids.feature(FEATURE.TEMPERATURE),
        category: DEVICE_FEATURE_CATEGORIES.TEMPERATURE_SENSOR,
        type: DEVICE_FEATURE_TYPES.SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.CELSIUS,
        min: 0,
        max: 120,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Power',
        external_id: ids.feature(FEATURE.POWER),
        category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
        type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.POWER,
        unit: DEVICE_FEATURE_UNITS.KILOWATT,
        min: 0,
        max: 10,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Hot water at 40 °C',
        external_id: ids.feature(FEATURE.HOT_WATER_40),
        category: DEVICE_FEATURE_CATEGORIES.VOLUME_SENSOR,
        type: DEVICE_FEATURE_TYPES.VOLUME_SENSOR.DECIMAL,
        unit: DEVICE_FEATURE_UNITS.LITER,
        min: 0,
        max: 1000,
        read_only: true,
        has_feedback: false,
        keep_history: true,
      },
      {
        name: 'Heater mode',
        external_id: ids.feature(FEATURE.MODE),
        category: DEVICE_FEATURE_CATEGORIES.TEXT,
        type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
        ...noRange,
        read_only: true,
        has_feedback: false,
        keep_history: false,
      },
    ],
  };
}

/** Discovery payloads of every heater of the account. */
export async function discoverDevices(gladys, config) {
  const heaters = await getHeaters(config, { force: true });
  return heaters.map((heater) => buildDevice(gladys, heater));
}

/** Publish the states of one heater, and fire the triggers that changed. */
export async function publishHeater(gladys, heater) {
  const ids = gladys.externalIds(DEVICE_TYPE, heater.id);
  const state = (key, value) => ({
    device_feature_external_id: ids.feature(key),
    state: value,
  });
  const states = [
    state(FEATURE.ON_OFF, heater.on ? 1 : 0),
    state(FEATURE.BOOST, heater.boost ? 1 : 0),
    state(FEATURE.AWAY, heater.away ? 1 : 0),
    state(FEATURE.HEATING, heater.powerKw > 0 ? 1 : 0),
    state(FEATURE.POWER, heater.powerKw),
  ];
  if (heater.temperature !== null) {
    states.push(state(FEATURE.TEMPERATURE, heater.temperature));
  }
  if (heater.target !== null) {
    states.push(state(FEATURE.TARGET_TEMPERATURE, heater.target));
  }
  if (heater.hotWater40 !== null) {
    states.push(state(FEATURE.HOT_WATER_40, heater.hotWater40));
  }
  await gladys.publishChangedStates(states, { heartbeat: 30 * 60 * 1000 });
  await gladys.publishState(ids.feature(FEATURE.MODE), { text: String(heater.mode) });

  const before = seen.get(heater.id);
  seen.set(heater.id, { online: heater.online, boost: heater.boost });
  // The first reading only sets the baseline: nothing "changed" yet.
  if (!before) {
    return;
  }
  const data = { device: ids.device, name: heater.name };
  if (before.online !== heater.online) {
    await gladys.publishSceneEvent(CONNECTION_CHANGED_TRIGGER, {
      ...data,
      state: heater.online ? 'online' : 'offline',
      online: heater.online,
    });
  }
  if (before.boost !== heater.boost) {
    await gladys.publishSceneEvent(BOOST_CHANGED_TRIGGER, {
      ...data,
      state: heater.boost ? 'on' : 'off',
      boost: heater.boost,
    });
  }
}

/** Poll one heater (Gladys asks, the cloud list is shared). */
export async function pollHeater(gladys, device, config) {
  const id = platformIdOf(gladys, device);
  const heaters = await getHeaters(config);
  const heater = heaters.find((h) => h.id === id);
  if (!heater) {
    logger.warn(`Heater ${id} is not in the account any more`);
    return false;
  }
  await publishHeater(gladys, heater);
  return true;
}

/** Re-read every heater now and publish them (after a command, a refresh). */
export async function refreshAll(gladys, config) {
  const heaters = await getHeaters(config, { force: true });
  for (const heater of heaters) {
    await publishHeater(gladys, heater);
  }
  return heaters;
}

// --- Commands ----------------------------------------------------------------
// One function per operation, shared by onSetValue, the scene actions and the
// dashboard widget.

export const commands = {
  power: (config, id, on) => (on ? oso.turnOn(config, id, true) : oso.turnOff(config, id, true)),
  boost: (config, id, on) => oso.turnOn(config, id, on),
  target: (config, id, temperature) => oso.setTargetTemperature(config, id, temperature),
  away: (config, id, on, days = DEFAULT_AWAY_DAYS) =>
    on ? oso.enableAwayMode(config, id, days) : oso.disableAwayMode(config, id),
};

/** Run a command then re-read the heater, so Gladys shows the real outcome. */
export async function runCommand(gladys, config, id, run) {
  await run();
  await refreshAll(gladys, config);
}

export async function onSetValue(gladys, { device, feature, value, config }) {
  const id = platformIdOf(gladys, device);
  const key = feature.external_id.slice(device.external_id.length + 1);
  const on = value === 1;
  switch (key) {
    case FEATURE.ON_OFF:
      return runCommand(gladys, config, id, () => commands.power(config, id, on));
    case FEATURE.BOOST:
      return runCommand(gladys, config, id, () => commands.boost(config, id, on));
    case FEATURE.AWAY:
      return runCommand(gladys, config, id, () => commands.away(config, id, on));
    case FEATURE.TARGET_TEMPERATURE:
      return runCommand(gladys, config, id, () => commands.target(config, id, Number(value)));
    default:
      throw new Error(`Feature ${key} is read-only`);
  }
}
