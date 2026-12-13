# OSO Energy

Chauffe-eau OSO Energy : température, mode, puissance, boost

## Installation

1. Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes.
2. Cherchez **OSO Energy** et cliquez sur **Installer**.
3. Attendez le démarrage du conteneur : l'intégration apparaît dans la liste.

## Configuration

1. Créez un compte gratuit sur le [portail développeur OSO Energy](https://api.osoenergy.no/), abonnez-vous à l'API des chauffe-eau et copiez votre **clé d'abonnement**.
2. Ouvrez l'onglet **Configuration** de l'intégration, collez la clé et enregistrez. **Tester la connexion** permet de la vérifier.
3. Réglez si besoin l'**intervalle de rafraîchissement** (60 s à 1 h, 5 min par défaut) : l'intégration lit le cloud OSO Energy, seule connexion utilisée (pas d'accès local).
4. Ouvrez l'onglet **Appareils** et lancez la recherche : tous les chauffe-eau de votre compte sont proposés. Ajoutez-les.

## Utilisation

Chaque chauffe-eau fournit : **Marche/arrêt**, **Température cible** (10–80 °C), **Boost** (chauffe jusqu'à la limite de température), **Mode absence** (vacances, 30 jours depuis un interrupteur), **Chauffe en cours**, **Température de l'eau**, **Puissance** en kW, **Eau chaude à 40 °C** (litres) et le texte **Mode du chauffe-eau**.

## Scènes et tableaux de bord

- **Déclencheurs** : _Connexion du chauffe-eau modifiée_ (en ligne/hors ligne) et _Boost modifié_.
- **Actions** : _Régler la température cible_, _Démarrer ou arrêter le boost_, _Régler le mode absence_ (avec une durée en jours) et _Rafraîchir les chauffe-eau_.
- **Widget** _Chauffe-eau_ : température de l'eau et puissance en direct, mode et connexion, boutons _Boost actif_ et _Boost arrêt_.

Remarque : les appels reprennent ceux de l'intégration Home Assistant. La température cible applique la même température aux 24 heures de la journée.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-oso-energy/issues).
