// -----------------------------------------------------------------------------
// Dashboard widget: the water heaters at a glance (live temperature and
// power, mode, connection) with boost shortcuts.
//
// Each entry of WIDGETS is keyed by the manifest widget `key` and exposes
// `get(gladys, { settings, language, units, config })` and an optional
// `action(gladys, { actionKey, params, settings, config })`.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import {
  FEATURE,
  commands,
  deviceExternalId,
  getHeaters,
  lastHeaters,
  platformIdOf,
  runCommand,
} from './devices/waterHeater.js';

const logger = createLogger({ name: 'widgets' });

export const HEATER_STATUS_WIDGET = 'heater_status';

export const WIDGET_ACTIONS = { BOOST_ON: 'boost_on', BOOST_OFF: 'boost_off' };

// A widget content has a budget: show the first heaters only.
const MAX_HEATERS = 2;

const text = (en, fr, de, es) => ({ en, fr, de, es });

const MODE_LABELS = {
  off: text('Off', 'Arrêt', 'Aus', 'Apagado'),
  auto: text('Auto', 'Auto', 'Auto', 'Auto'),
  manual: text('Manual', 'Manuel', 'Manuell', 'Manual'),
  legionella: text('Legionella', 'Légionelle', 'Legionellen', 'Legionella'),
  powersave: text('Power save', 'Économie', 'Energiesparen', 'Ahorro'),
  extraenergy: text('Boost', 'Boost', 'Boost', 'Boost'),
  voltage: text('Voltage', 'Tension', 'Spannung', 'Tensión'),
};

function modeLabel(mode) {
  return MODE_LABELS[String(mode).toLowerCase()] ?? String(mode).slice(0, 40);
}

function heaterComponents(gladys, heater) {
  const ids = gladys.externalIds('water-heater', heater.id);
  const device = deviceExternalId(gladys, heater.id);
  return [
    // Live tiles: they follow the published states, no TTL involved.
    {
      type: 'value',
      label: text('Water', 'Eau', 'Wasser', 'Agua'),
      icon: 'thermometer',
      device_feature: ids.feature(FEATURE.TEMPERATURE),
    },
    {
      type: 'value',
      label: text('Power', 'Puissance', 'Leistung', 'Potencia'),
      icon: 'zap',
      device_feature: ids.feature(FEATURE.POWER),
    },
    {
      type: 'status',
      items: [
        {
          label: String(heater.name).slice(0, 40),
          icon: 'droplet',
          value: modeLabel(heater.mode),
          color: heater.online ? WIDGET_COLORS.SUCCESS : WIDGET_COLORS.DANGER,
        },
        {
          label: text('Boost', 'Boost', 'Boost', 'Boost'),
          icon: 'trending-up',
          value: heater.boost
            ? text('On', 'Actif', 'An', 'Activo')
            : text('Off', 'Inactif', 'Aus', 'Inactivo'),
          color: heater.boost ? WIDGET_COLORS.WARNING : WIDGET_COLORS.NEUTRAL,
        },
      ],
    },
    // `params` are declared here and sent back as-is: the handler never
    // receives user input.
    {
      type: 'button',
      label: text('Boost on', 'Boost actif', 'Boost an', 'Boost activo'),
      icon: 'zap',
      style: 'primary',
      action: { key: WIDGET_ACTIONS.BOOST_ON, params: { device } },
    },
    {
      type: 'button',
      label: text('Boost off', 'Boost arrêt', 'Boost aus', 'Boost apagado'),
      icon: 'zap-off',
      style: 'secondary',
      action: { key: WIDGET_ACTIONS.BOOST_OFF, params: { device } },
    },
  ];
}

export const WIDGETS = {
  [HEATER_STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${HEATER_STATUS_WIDGET}`);
      let heaters = lastHeaters();
      try {
        heaters = await getHeaters(config);
      } catch (err) {
        // Show the last known heaters rather than an error tile.
        logger.warn(`Widget: cloud read failed: ${err.message}`);
      }
      if (heaters.length === 0) {
        return {
          ttl_seconds: 60,
          components: [
            {
              type: 'text',
              text: text(
                'No water heater found: check the subscription key.',
                'Aucun chauffe-eau trouvé : vérifiez la clé d’abonnement.',
                'Kein Warmwasserspeicher gefunden: Abonnementschlüssel prüfen.',
                'No se encontró ningún termo: compruebe la clave de suscripción.',
              ),
            },
          ],
        };
      }
      return {
        ttl_seconds: 300,
        components: heaters.slice(0, MAX_HEATERS).flatMap((h) => heaterComponents(gladys, h)),
      };
    },

    async action(gladys, { actionKey, params, config }) {
      logger.info(`onWidgetAction <- ${HEATER_STATUS_WIDGET}.${actionKey}`);
      const id = platformIdOf(gladys, { external_id: String(params.device) });
      if (!id) {
        throw new Error('Unknown water heater');
      }
      if (actionKey === WIDGET_ACTIONS.BOOST_ON || actionKey === WIDGET_ACTIONS.BOOST_OFF) {
        const on = actionKey === WIDGET_ACTIONS.BOOST_ON;
        await runCommand(gladys, config, id, () => commands.boost(config, id, on));
        return on
          ? text('Boost requested.', 'Boost demandé.', 'Boost angefordert.', 'Boost solicitado.')
          : text('Boost stopped.', 'Boost arrêté.', 'Boost beendet.', 'Boost detenido.');
      }
      // Throwing acks the action as failed: the message reaches the user.
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
