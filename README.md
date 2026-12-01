# Junto

Application Android de **jeux multijoueurs** pour jouer entre amis : solo contre des bots,
par Internet, ou à proximité en **Bluetooth direct** / **Wi-Fi Direct** — et fully hors ligne.

## Sommaire

- [Stack](#stack)
- [Compatibilité Android](#compatibilité-android)
- [Modes de jeu](#modes-de-jeu)
- [Catalogue : 54 jeux](#catalogue--50-jeux)
- [Architecture](#architecture)
- [Démarrage](#démarrage)
- [Tests](#tests)
- [Build native (APK)](#build-native-apk)
- [Ce qui est vérifié / ce qui ne l'est pas](#honnêteté-des-revendications)

## Stack

- **Expo / React Native (TypeScript)** pour l'interface native mobile (pas de WebView).
- **Moteur de jeu pur TypeScript** (`src/game-engine`, `src/games`) : règles indépendantes de l'UI, testables sans écran.
- **Modules natifs Android Kotlin** locaux (`modules/bluetooth`, `modules/wifidirect`) pour le Bluetooth RFCOMM et le Wi-Fi Direct — testables uniquement dans une **build native (APK/dev build)**, jamais dans Expo Go ni le web.
- **Backend WebSocket Node** (`server/`) pour les salons Internet (autorité serveur sur les salles, présences, actions, chat).

## Compatibilité Android

| Élément | Valeur |
|---|---|
| `minSdkVersion` | **28 (Android 9)** — ne pas relever sans accord explicite |
| `targetSdkVersion` / `compileSdkVersion` | **36 (Android 16)** |

Les chemins de permissions sont séparés par version : localisation requise pour la découverte Bluetooth avant Android 12, `BLUETOOTH_SCAN/CONNECT/ADVERTISE` + appareils à proximité depuis Android 12, `NEARBY_WIFI_DEVICES` depuis Android 13. Aucun refus de l'utilisateur n'est contourné ; si Bluetooth/Wi-Fi est éteint ou non supporté, une explication actionnable est affichée.

## Modes de jeu

1. **Solo** — jeu au choix, difficulté **1 à 10** (effet réel sur les bots), 1 à 3 bots.
2. **Amis par Internet** — salon avec code d'invitation à 4 caractères, chat, actions, snapshots via le backend.
3. **Bluetooth direct** — découverte + socket **RFCOMM** natif, hôte accepte max 4 clients, visibilité temporaire demandée réellement.
4. **Wi-Fi Direct** — API Android P2P, groupe confirmé (adresse + rôle) puis handshake avant « connecté ».
5. **Hors ligne** — le solo reste pleinement jouable sans aucune connexion.

## Catalogue : 54 jeux

Répartition : **4 arcade 2D/3D temps réel · 7 sociaux · 12 quiz · 11 logique · 10 mots · 7 mémoire · 3 réflexes**.
Chaque jeu a des règles, des entrées joueur, une validation, une progression de manche et une condition de fin.
Voir `src/games/catalog/` et les banques de contenu dans `src/games/data/`.

## Architecture

```
app/                  écrans Expo Router (accueil, catalogue, solo, salons, BT, Wi-Fi Direct, réglages, partie)
src/
  game-engine/        moteur pur : état, actions idempotentes, tours, scores, bots, reprise (types.ts, engine.ts)
  games/              catalogue de 54 jeux (déclaratif) + banques de contenu
  transport/          protocole versionné commun + adaptateurs (internet, bluetooth, wifidirect, offline) + lobby
  session/            session solo (bots cadencés ≥ 6 s)
  storage/            AsyncStorage (préfs) + SecureStore (jetons de siège, jamais logués)
  profile/            profil local (nom, avatar, niveau)
  theme/              Clair / Sombre / Système (choix persisté distinct de la palette appliquée)
modules/
  bluetooth/          module natif Android (Kotlin) : serveur/client RFCOMM, heartbeat, nettoyage
  wifidirect/         module natif Android (Kotlin) : WifiP2pManager, groupe P2P, transport local
server/               backend WebSocket des salons Internet (autorité serveur)
android/              config Gradle : minSdk 28, target/compile 36
```

## Démarrage

```bash
npm install
npm start            # Metro (Expo)
npm run android      # build native dev (nécessite Android SDK + JDK 17)
npm run server       # backend des salons Internet (ws://localhost:8787)
```

## Tests

```bash
npm test             # moteur de jeu + catalogue (54 jeux validés, idempotence, bots, reprise, snapshots)
```

## Build native (APK)

Le Bluetooth et le Wi-Fi Direct ne sont réels que dans une **APK/dev build** contenant les modules natifs compilés :

```bash
npx expo run:android          # dev build locale
# ou build cloud : eas build --platform android   (profil APK)
```

Ne jamais annoncer « Bluetooth fonctionne » sur la base d'Expo Go, d'un aperçu web ou de tests unitaires seuls.

## Honnêteté des revendications

- ✅ Vérifié ici : moteur de jeu (12 tests Jest), catalogue de 54 jeux validé, idempotence des actions, remplacement par bot + reprise par `seatToken`, sérialisation des snapshots.
- ⚠️ À vérifier sur vrais appareils : découverte Bluetooth/Wi-Fi Direct, handshake, échange de chat/actions, déconnexion/reprise — au minimum **deux appareils**, un sous **Android 9 (API 28)** et un sous **Android 16 (API 36)**, via une APK native.
