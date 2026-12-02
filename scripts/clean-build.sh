#!/bin/sh
# Libère l'espace pris par les artefacts de build (régénérables) :
#   ./scripts/clean-build.sh
# Supprime : android/app/build, android/build, android/.gradle, ~/.gradle/caches
# Garde : le code source, node_modules, ~/.gradle/wrapper (gradle lui-même).
# L'APK publiée reste dispo sur GitHub (releases).
set -e
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
rm -rf "$ROOT/android/app/build" "$ROOT/android/build" "$ROOT/android/.gradle" "$HOME/.gradle/caches"
echo "Artefacts de build supprimés. Espace libéré :"
df -h / | tail -1
