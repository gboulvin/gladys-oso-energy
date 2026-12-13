// -----------------------------------------------------------------------------
// Scene actions: operations a scene author places in a scene. Each one is
// declared in the manifest `scene_actions` (key, fields, outputs) and handled
// here by the same `key`; index.js registers them with `gladys.onSceneAction`.
//
// Scene TRIGGERS are the other direction: the poll fires them with
// `publishSceneEvent` (see src/devices/waterHeater.js).
//
// Rules: `fields` arrive resolved; resolve an object of the declared
// `outputs` (scalars only); throwing fails THIS action only; never fire a
// scene event as a consequence of an action (a scene could loop).
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { commands, platformIdOf, refreshAll, runCommand } from './devices/waterHeater.js';

const logger = createLogger({ name: 'scenes' });

// The `"source": "devices"` fields hold the external_id of the chosen device.
function heaterId(gladys, externalId) {
  const id = platformIdOf(gladys, { external_id: String(externalId) });
  if (!id) {
    throw new Error(`Not an OSO Energy water heater: ${externalId}`);
  }
  return id;
}

export const SCENE_ACTIONS = {
  async set_target_temperature(gladys, { fields, config }) {
    logger.info(`Scene action set_target_temperature <- ${fields.device}`);
    const id = heaterId(gladys, fields.device);
    const temperature = Number(fields.temperature);
    if (!Number.isFinite(temperature)) {
      throw new Error('The temperature must be a number');
    }
    await runCommand(gladys, config, id, () => commands.target(config, id, temperature));
    return { temperature: Math.round(temperature) };
  },

  async set_boost(gladys, { fields, config }) {
    logger.info(`Scene action set_boost <- ${fields.device}`);
    const id = heaterId(gladys, fields.device);
    const boost = fields.boost === 'on';
    await runCommand(gladys, config, id, () => commands.boost(config, id, boost));
    return { boost };
  },

  async set_away_mode(gladys, { fields, config }) {
    logger.info(`Scene action set_away_mode <- ${fields.device}`);
    const id = heaterId(gladys, fields.device);
    const away = fields.away === 'on';
    const days = Number(fields.days) > 0 ? Math.round(Number(fields.days)) : undefined;
    await runCommand(gladys, config, id, () => commands.away(config, id, away, days));
    return { away };
  },

  async refresh_heaters(gladys, { config }) {
    logger.info('Scene action refresh_heaters');
    const heaters = await refreshAll(gladys, config);
    return { count: heaters.length };
  },
};
