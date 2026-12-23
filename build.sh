#!/usr/bin/env bash
set -euo pipefail
: "${SIGN_STORE:?Ruta a la clave PKCS12}" "${SIGN_PASS:?Contraseña de firma}"
bt="${BUILD_TOOLS:-${ANDROID_HOME:-}/build-tools/35.0.0}"
api="${ANDROID_JAR:-${ANDROID_HOME:-}/platforms/android-35/android.jar}"
npm run web
rm -rf build
mkdir -p build/{classes,dex}
"$bt/aapt2" compile --dir res -o build/res.zip
"$bt/aapt2" link -I "$api" --manifest AndroidManifest.xml -A assets -o build/base.apk build/res.zip
javac --release 11 -classpath "$api" -d build/classes src/*.java
"$bt/d8" --lib "$api" --min-api 28 --output build/dex $(find build/classes -name '*.class')
(cd build/dex && zip -q ../base.apk classes.dex)
"$bt/zipalign" -f -p 4 build/base.apk build/aligned.apk
"$bt/apksigner" sign --ks "$SIGN_STORE" --ks-pass env:SIGN_PASS --out build/Andcreate.apk build/aligned.apk
"$bt/apksigner" verify --verbose --print-certs build/Andcreate.apk
"$bt/aapt" dump badging build/Andcreate.apk | head -n 4 || true
