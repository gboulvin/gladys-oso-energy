# OSO Energy

OSO-Energy-Warmwasserspeicher: Temperatur, Modus, Leistung, Boost

## Installation

1. Öffnen Sie in Gladys **Integrationen** und dann den Store für externe Integrationen.
2. Suchen Sie **OSO Energy** und klicken Sie auf **Installieren**.
3. Warten Sie, bis der Container gestartet ist: die Integration erscheint in der Liste.

## Konfiguration

1. Erstellen Sie ein kostenloses Konto im [OSO-Energy-Entwicklerportal](https://api.osoenergy.no/), abonnieren Sie die Warmwasserspeicher-API und kopieren Sie Ihren **Abonnementschlüssel**.
2. Öffnen Sie den Tab **Konfiguration** der Integration, fügen Sie den Schlüssel ein und speichern Sie. Mit **Verbindung testen** prüfen Sie ihn.
3. Stellen Sie bei Bedarf das **Aktualisierungsintervall** ein (60 s bis 1 h, standardmäßig 5 min): die Integration liest die OSO-Energy-Cloud, die einzige genutzte Verbindung (kein lokaler Zugriff).
4. Öffnen Sie den Tab **Geräte** und starten Sie die Suche: alle Warmwasserspeicher Ihres Kontos werden angeboten. Fügen Sie sie hinzu.

## Verwendung

Jeder Warmwasserspeicher liefert: **Ein/Aus**, **Zieltemperatur** (10–80 °C), **Boost** (bis zur Temperaturgrenze aufheizen), **Abwesenheitsmodus** (Urlaub, 30 Tage über einen Schalter), **Heizt**, **Wassertemperatur**, **Leistung** in kW, **Warmwasser bei 40 °C** (Liter) und den Text **Speichermodus**.

## Szenen und Dashboards

- **Auslöser**: _Verbindung des Speichers geändert_ (online/offline) und _Boost geändert_.
- **Aktionen**: _Zieltemperatur einstellen_, _Boost starten oder beenden_, _Abwesenheitsmodus einstellen_ (mit Dauer in Tagen) und _Warmwasserspeicher aktualisieren_.
- **Widget** _Warmwasserspeicher_: Wassertemperatur und Leistung live, Modus und Verbindung sowie die Schaltflächen _Boost an_ und _Boost aus_.

Hinweis: Die Aufrufe entsprechen der Home-Assistant-Integration. Die Zieltemperatur gilt für alle 24 Stunden des Tages.

## Hilfe

Eine Frage oder ein Problem? Fragen Sie im [Gladys-Community-Forum](https://community.gladysassistant.com) oder eröffnen Sie ein Issue im [GitHub-Repository](https://github.com/gboulvin/gladys-oso-energy/issues).
