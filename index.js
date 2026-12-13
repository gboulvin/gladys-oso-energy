// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration.
//
// Role of this file: wire the SDK to the OSO Energy water heaters
// (src/devices/). It holds NO cloud logic: that lives in src/oso.js and the
// device module. This
// file only:
//   1. instantiates the SDK (connection, auth, reconnection: handled for you);
//   2. registers the event handlers BEFORE connect();
//   3. connects and publishes the discovered devices.
//
// Environment variables provided by the Gladys supervisor to the container:
//   - GLADYS_HOST_API_URL         (host API URL)
//   - GLADYS_INTEGRATION_TOKEN    (integration-scoped JWT)
//   - GLADYS_INTEGRATION_SELECTOR (integration identifier)
// The SDK reads them automatically: `new GladysIntegration()` is enough.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig } from './src/config.js';
import { buildDiscoveredDevices, createPoller, waterHeater } from './src/devices/index.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// Without a subscription key there is nothing to discover: publish an empty
// list rather than failing the scan with an error the user cannot act on.
async function publishDevices() {
  if (!config.api_key) {
    logger.warn('No subscription key configured yet');
    return false;
  }
  await gladys.publishDiscoveredDevices(await buildDiscoveredDevices(gladys, config));
  return true;
}

const MISSING_KEY = {
  en: 'Enter the OSO Energy subscription key in the configuration.',
  fr: "Saisissez la clé d'abonnement OSO Energy dans la configuration.",
  de: 'Geben Sie den OSO-Energy-Abonnementschlüssel in der Konfiguration ein.',
  es: 'Introduzca la clave de suscripción de OSO Energy en la configuración.',
};

// Report the application-level status shown in the Configuration screen.
async function reportStatus(err) {
  if (!config.api_key) {
    return gladys.setConnectionStatus(false, MISSING_KEY);
  }
  if (err) {
    return gladys.setConnectionStatus(false, {
      en: 'The OSO Energy cloud refused or did not answer: check the subscription key.',
      fr: "Le cloud OSO Energy a refusé ou n'a pas répondu : vérifiez la clé d'abonnement.",
      de: 'Die OSO-Energy-Cloud hat abgelehnt oder nicht geantwortet: Schlüssel prüfen.',
      es: 'La nube de OSO Energy rechazó o no respondió: compruebe la clave.',
    });
  }
  return gladys.setConnectionStatus(true);
}

// --- Discovery: Gladys asks for the list of devices --------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await publishDevices();
});

// --- Command: the user acts on a controllable feature ------------------------
gladys.onSetValue(async (device, feature, value) => {
  logger.info(`onSetValue <- ${feature.external_id} = ${value}`);
  // Throwing makes the SDK send a success:false acknowledgement to Gladys.
  await waterHeater.onSetValue(gladys, { device, feature, value, config });
});

// --- Polling: Gladys asks to refresh a device --------------------------------
// Gladys polls once a minute; the poller reads the cloud at the interval the
// user chose in the config (one request serves every heater).
const pollDevice = createPoller();
gladys.onPoll(async (device) => {
  try {
    if (!(await pollDevice(gladys, device, config))) {
      logger.debug(`onPoll skipped (not due) for ${device.external_id}`);
    }
    await reportStatus();
  } catch (err) {
    logger.error(`onPoll failed for ${device.external_id}: ${err.message}`);
    await reportStatus(err).catch(() => {});
    throw err;
  }
});

// --- Manifest action: button in the Configuration screen ---------------------
gladys.onAction('test_connection', async () => {
  if (!config.api_key) {
    return MISSING_KEY;
  }
  const heaters = await waterHeater.getHeaters(config, { force: true });
  return {
    en: `Connected to OSO Energy: ${heaters.length} water heater(s) found.`,
    fr: `Connecté à OSO Energy : ${heaters.length} chauffe-eau trouvé(s).`,
    de: `Mit OSO Energy verbunden: ${heaters.length} Warmwasserspeicher gefunden.`,
    es: `Conectado a OSO Energy: ${heaters.length} termo(s) encontrado(s).`,
  };
});

// --- Scene actions (see src/scenes.js) ---------------------------------------
// Scene TRIGGERS need no handler: the poll fires them with publishSceneEvent.
for (const [actionKey, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(actionKey, (fields) => handler(gladys, { fields, config }));
}

// --- Dashboard widgets (see src/widgets.js) ----------------------------------
for (const [widgetKey, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(widgetKey, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(widgetKey, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  waterHeater.resetHeatersCache();
  try {
    await publishDevices();
    await reportStatus();
  } catch (err) {
    logger.error(`Discovery failed: ${err.message}`);
    await reportStatus(err).catch(() => {});
  }
  refreshWidgets(gladys);
});

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await publishDevices();
    await reportStatus();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error(`Post-connection initialization failed: ${err.message}`);
    await reportStatus(err).catch(() => {});
  }
});

// --- Graceful shutdown -------------------------------------------------------
gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

// --- Startup -----------------------------------------------------------------
logger.info('Starting the OSO Energy integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
