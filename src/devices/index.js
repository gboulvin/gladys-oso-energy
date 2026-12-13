// -----------------------------------------------------------------------------
// Device registry: the OSO Energy integration has a single device type (the
// water heater), discovered from the cloud account. This module dispatches the
// SDK events to it and applies the refresh interval chosen by the user.
// -----------------------------------------------------------------------------

import { DEVICE_POLL_FREQUENCIES } from '@gladysassistant/integration-sdk';
import * as waterHeater from './waterHeater.js';

export { waterHeater };

// Every scene trigger key the devices fire: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export const SCENE_TRIGGER_KEYS = waterHeater.SCENE_TRIGGER_KEYS;

/** Discovery payload for Gladys (every heater of the account). */
export function buildDiscoveredDevices(gladys, config) {
  return waterHeater.discoverDevices(gladys, config);
}

// Gladys' poll ticks drift by a few milliseconds: a read due within the next
// half-minute runs now, so a 300 s interval does not slip to 360 s.
const POLL_TOLERANCE_MS = DEVICE_POLL_FREQUENCIES.EVERY_MINUTES / 2;

/**
 * Create the `onPoll` dispatcher: read the heater at the refresh interval the
 * user chose (`poll_frequency` config, in seconds). Gladys polls at most once
 * a minute, so the slower interval is applied by skipping polls.
 *
 * Resolves `true` when the device was read, `false` when skipped. A read that
 * throws is retried at the next poll.
 */
export function createPoller() {
  const lastReads = new Map();
  return async function pollDevice(gladys, device, config) {
    if (waterHeater.platformIdOf(gladys, device) === null) {
      return false;
    }
    const now = Date.now();
    const lastRead = lastReads.get(device.external_id);
    if (
      lastRead !== undefined &&
      now - lastRead < config.poll_frequency * 1000 - POLL_TOLERANCE_MS
    ) {
      return false;
    }
    const read = await waterHeater.pollHeater(gladys, device, config);
    if (read) {
      lastReads.set(device.external_id, now);
    }
    return read;
  };
}
