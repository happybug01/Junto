#!/bin/sh
# Branche la signature release sur le keystore fourni via ~/.gradle/gradle.properties
# (MYAPP_RELEASE_STORE_FILE, MYAPP_RELEASE_STORE_PASSWORD, MYAPP_RELEASE_KEY_ALIAS, MYAPP_RELEASE_KEY_PASSWORD).
# Le keystore et les mots de passe ne sont JAMAIS commités dans le dépôt.
set -e
GRADLE_FILE="$(cd "$(dirname "$0")/.." && pwd)/android/app/build.gradle"

python3 - "$GRADLE_FILE" <<'PY'
import sys
p = sys.argv[1]
s = open(p).read()

# 1. ajouter le bloc signingConfigs.release s'il manque
if "MYAPP_RELEASE_STORE_FILE" not in s:
    s = s.replace(
        """            keyPassword 'android'
        }
    }""",
        """            keyPassword 'android'
        }
        release {
            if (project.hasProperty('MYAPP_RELEASE_STORE_FILE')) {
                storeFile file(MYAPP_RELEASE_STORE_FILE)
                storePassword MYAPP_RELEASE_STORE_PASSWORD
                keyAlias MYAPP_RELEASE_KEY_ALIAS
                keyPassword MYAPP_RELEASE_KEY_PASSWORD
            }
        }
    }""",
        1,
    )

# 2. forcer les bons signingConfig par buildType (debug -> debug, release -> release)
s = s.replace(
    """        debug {
            signingConfig signingConfigs.release
        }""",
    """        debug {
            signingConfig signingConfigs.debug
        }""",
)
s = s.replace(
    """            signingConfig signingConfigs.debug
            def enableShrinkResources""",
    """            signingConfig signingConfigs.release
            def enableShrinkResources""",
)
open(p, "w").write(s)
print("signing configuré:", p)
PY
