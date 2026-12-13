// Shared fixtures: a fake OSO Energy cloud (no network, ever).
import { resetHeatersCache, forgetSeen } from '../src/devices/waterHeater.js';

export const RAW_HEATER = {
  deviceId: 'abc-123',
  deviceName: 'Cellar heater',
  connectionState: { connectionState: 'Connected' },
  control: {
    heater: 'on',
    mode: 'auto',
    currentTemperature: 61.5,
    targetTemperature: 65,
    minTemperature: 10,
    maxTemperature: 80,
  },
  powerConsumption: 2.1,
  isInExtraEnergy: false,
  isInPowerSave: false,
  data: { capacityMixedWater40: 180 },
};

/**
 * Replace fetch with a fake cloud. `devices` is mutable (the tests change it
 * between polls); every request is recorded in `calls`.
 */
export function fakeCloud(t, devices = [structuredClone(RAW_HEATER)]) {
  resetHeatersCache();
  forgetSeen();
  const cloud = { devices, calls: [], status: 200 };
  t.mock.method(globalThis, 'fetch', async (url, init = {}) => {
    cloud.calls.push({
      method: init.method,
      path: new URL(url).pathname + new URL(url).search,
      headers: init.headers,
      body: init.body ? JSON.parse(init.body) : undefined,
    });
    const isList = new URL(url).pathname.endsWith('/Device/All');
    return {
      ok: cloud.status < 400,
      status: cloud.status,
      text: async () => (isList ? JSON.stringify(cloud.devices) : ''),
    };
  });
  t.after(() => {
    resetHeatersCache();
    forgetSeen();
  });
  return cloud;
}

export const CONFIG = { api_key: 'secret-key', poll_frequency: 60 };
