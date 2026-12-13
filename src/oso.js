// -----------------------------------------------------------------------------
// OSO Energy cloud client (same REST API as the Home Assistant integration,
// `pyosoenergyapi`). Authentication is a subscription key from the OSO Energy
// developer portal, sent in the `Ocp-Apim-Subscription-Key` header.
//
// The key is never logged and never put in an error message.
// -----------------------------------------------------------------------------

const BASE_URL = 'https://api.osoenergy.no/water-heater-api/1';
const TIMEOUT_MS = 10_000;

// Heater limits of the OSO water heaters, used when the cloud does not say.
export const DEFAULT_MIN_TEMPERATURE = 10;
export const DEFAULT_MAX_TEMPERATURE = 80;

export class OsoError extends Error {
  constructor(message, status) {
    super(message);
    this.name = 'OsoError';
    this.status = status;
  }
}

async function request(config, method, path, body) {
  if (!config.api_key) {
    throw new OsoError('No OSO Energy subscription key configured');
  }
  let response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      method,
      headers: {
        'content-type': 'application/json',
        accept: '*/*',
        'Ocp-Apim-Subscription-Key': config.api_key,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    throw new OsoError(`OSO Energy cloud unreachable: ${err.message}`);
  }
  if (response.status === 401 || response.status === 403) {
    throw new OsoError('OSO Energy refused the subscription key', response.status);
  }
  if (!response.ok) {
    throw new OsoError(`OSO Energy answered HTTP ${response.status}`, response.status);
  }
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

/**
 * Normalize one device of `GET /Device/All`.
 * @param {Record<string, any>} raw
 */
export function parseHeater(raw) {
  const control = raw.control ?? {};
  const number = (value) => (Number.isFinite(Number(value)) ? Number(value) : null);
  return {
    id: String(raw.deviceId),
    name: raw.deviceName || 'Water heater',
    online: raw.connectionState?.connectionState === 'Connected',
    on: control.heater === 'on',
    mode: control.mode ?? 'off',
    temperature: number(control.currentTemperature),
    target: number(control.targetTemperature),
    min: number(control.minTemperature) || DEFAULT_MIN_TEMPERATURE,
    max: number(control.maxTemperature) || DEFAULT_MAX_TEMPERATURE,
    powerKw: number(raw.powerConsumption) ?? 0,
    boost: raw.isInExtraEnergy === true,
    away: raw.isInPowerSave === true,
    hotWater40: number(raw.data?.capacityMixedWater40),
    profile: Array.isArray(raw.profile) ? raw.profile : null,
  };
}

/** List the water heaters of the account. */
export async function listHeaters(config) {
  const devices = await request(config, 'GET', '/Device/All');
  return (Array.isArray(devices) ? devices : []).filter((d) => d?.deviceId).map(parseHeater);
}

/** Turn the heater on; `fullUtilization` heats up to the temperature limit (boost). */
export function turnOn(config, id, fullUtilization) {
  return request(
    config,
    'POST',
    `/Device/${encodeURIComponent(id)}/TurnOn?fullUtilizationParam=${fullUtilization}`,
  );
}

export function turnOff(config, id, fullUtilization) {
  return request(
    config,
    'POST',
    `/Device/${encodeURIComponent(id)}/TurnOff?fullUtilizationParam=${fullUtilization}`,
  );
}

/** Aim for one temperature all day long: a profile of 24 identical hours (UTC). */
export function setTargetTemperature(config, id, temperature) {
  const target = Math.round(temperature);
  return request(config, 'PUT', `/Device/${encodeURIComponent(id)}/Profile`, {
    hours: Array(24).fill(target),
  });
}

/** Away (holiday) mode for `days` days from now. */
export function enableAwayMode(config, id, days) {
  const start = new Date();
  const end = new Date(start.getTime() + days * 24 * 3600 * 1000);
  return request(
    config,
    'POST',
    `/Device/${encodeURIComponent(id)}/HolidayMode/${start.toISOString()}/${end.toISOString()}`,
  );
}

export function disableAwayMode(config, id) {
  return request(config, 'DELETE', `/Device/${encodeURIComponent(id)}/HolidayMode`);
}
