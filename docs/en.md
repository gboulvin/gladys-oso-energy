# OSO Energy

OSO Energy water heaters: temperature, mode, power, boost

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **OSO Energy** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

1. Create a free account on the [OSO Energy developer portal](https://api.osoenergy.no/), subscribe to the water heater API and copy your **subscription key**.
2. Open the **Configuration** tab of the integration, paste the key and save. Use **Test the connection** to check it.
3. Optionally set the **refresh interval** (60 s to 1 h, 5 min by default): the integration reads the OSO Energy cloud, which is the only connection used (no local access).
4. Open the **Devices** tab and scan: every water heater of your account is offered. Add them.

## Usage

Each water heater gives: **Power** (on/off), **Target temperature** (10–80 °C), **Boost** (heat up to the temperature limit), **Away mode** (holiday, 30 days when switched on from a switch), **Heating**, **Water temperature**, **Power** in kW, **Hot water at 40 °C** (litres) and the **Heater mode** text.

## Scenes and dashboards

- **Triggers**: _Water heater connection changed_ (online/offline) and _Boost changed_.
- **Actions**: _Set the target temperature_, _Start or stop the boost_, _Set the away mode_ (with a duration in days) and _Refresh the water heaters_.
- **Widget** _Water heaters_: water temperature and power live, mode and connection, plus _Boost on_ and _Boost off_ buttons.

Note: the calls mirror the Home Assistant integration. The target temperature applies the same temperature to the 24 hours of the day.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-oso-energy/issues).
