// -----------------------------------------------------------------------------
// Integration configuration, filled in by the user in Gladys from the
// `config_schema` of the manifest. This module only provides defaults and
// normalizes the received object, so the rest of the code never meets
// `undefined`.
// -----------------------------------------------------------------------------

// Defaults: they MUST stay consistent with the `default` values declared in the
// `config_schema` of the manifest.
export const DEFAULT_CONFIG = {
  // Subscription key of the OSO Energy developer portal (a secret, no default).
  api_key: '',
  // Seconds between two reads of the cloud. Gladys polls at most once a
  // minute: slower intervals are applied by skipping polls (see createPoller).
  poll_frequency: 300,
};

/**
 * Merge the user config with the defaults.
 * @param {Record<string, unknown>} raw config returned by the SDK
 */
export function normalizeConfig(raw = {}) {
  const frequency = Number(raw.poll_frequency ?? DEFAULT_CONFIG.poll_frequency);
  return {
    ...DEFAULT_CONFIG,
    ...raw,
    // The key is pasted by hand: stray spaces or a newline would make the
    // cloud refuse it.
    api_key: String(raw.api_key ?? DEFAULT_CONFIG.api_key).trim(),
    // Force the type (a form sends strings) and fall back on a nonsense value.
    poll_frequency: Number.isFinite(frequency) && frequency > 0 ? frequency : 300,
  };
}
