# Referencias de comportamiento

Andcreate tiene su propio motor de pintura en Canvas 2D y su propia ilustración de ejemplo. Este repositorio no incluye binarios, código ni recursos de otros editores.

## Krita para Android · 1.1.0

Analicé el [APK oficial de Krita 5.3.5.1 para ARM64](https://download.kde.org/stable/krita/5.3.5/krita-arm64-v8a-5.3.5.1-release-signed.apk) con [REA 7.2.0](https://github.com/morluto/rea). Verifiqué la firma con apksigner. El SHA-256 del archivo fue `9e0596ef145d5bc4185aea09a6704e89caeca5f27bf64aa79b5eb0106df33f34`.

El inventario del paquete y de sus enlaces JNI abarcó 5352 entradas y 375 bibliotecas. Extraje los 14 archivos de motores de pintura que coinciden con el patrón inferior y examiné las cadenas de cada uno. Entre los controles detectados figuran *Hatching Angle*, *Crosshatching*, *Particle Count*, *Spacing* y *Density*. Los nombres de módulos permitieron identificar otros flujos, entre ellos el histograma, la paleta y los filtros. La inspección estática aporta nombres y opciones. Los algoritmos de Andcreate son propios.

| Referencia | Implementación en Andcreate |
| --- | --- |
| Pinceles y opciones de trazo | Cerdas, trama, cruzado, partículas, cuadrícula, píxel, acuarela, carboncillo, neón y estrellas. Espaciado, densidad y ángulo según la punta |
| Presets y utilidades de dibujo | Favoritos, vista previa, sello a partir de una capa, simetría radial y repetición en bordes |
| Color y geometría | Histograma, extracción de paleta, degradado lineal o radial, estrella y hexágono |
| Complementos de efectos | Mosaico, póster, semitono, contorno, grano, mapa de color y onda con vista previa y deshacer |

Los módulos de [pintura](../src/paint.js) y [efectos](../src/extras.js) se incluyen en la app. No se ejecutan complementos de Krita ni se importan sus archivos de pinceles o proyectos.

Para reproducir el análisis con la CLI y el proveedor Android configurados, usa una ruta absoluta en `APK` y un directorio temporal vacío.

```sh
apksigner verify --print-certs "$APK"
rea inspect-android-package "$APK" --detail complete --json
rea inspect-android-jni-bindings "$APK" --detail complete --json
unzip -j "$APK" 'lib/arm64-v8a/lib_krita*paintop*.so'
for engine in "$PWD"/lib_krita*paintop*.so; do
  rea inspect-file-strings "$engine" --min-length 6 --encodings utf-8 --detail complete --json > "$engine.json"
done
```

Prefijos de evidencia de esta ejecución del inventario `ev_9623ce63064ce3` y `ev_49a931b81b873e`. Para trama y cerdas corresponden `ev_6688f7facb67a8` y `ev_cee576e43305e8`.

## Blender y Grease Pencil · 1.1.0

Elegí [Blender](https://www.blender.org/features/grease-pencil/) por la combinación de dibujo 2D, fotogramas clave, capas, controles de tiempo y previsualización. Comparé las estrellas públicas de GitHub como indicador de interés entre cuatro proyectos gratuitos y de código abierto. Los recuentos cambian y no permiten determinar los usuarios activos ni establecer qué programa es el más completo para todas las técnicas.

| Repositorio | Estrellas al consultar la API |
| --- | ---: |
| [Blender](https://github.com/blender/blender) | 24 181 |
| [OpenToonz](https://github.com/opentoonz/opentoonz) | 8595 |
| [Synfig](https://github.com/synfig/synfig) | 2580 |
| [Pencil2D](https://github.com/pencil2d/pencil) | 1994 |

REA inspeccionó el ejecutable Linux de Blender 4.3.2 y cuatro módulos Python compilados a partir de los scripts de interfaz instalados. SHA-256 del ejecutable `0dfe9af0f3e67643ecf15327fa5e14e7315f61d1a81afdcafe76a71b1918e2b4`. Prefijos de evidencia para el ejecutable, Grease Pencil y la hoja de tiempos `ev_d7192375d9c308`, `ev_fe0d5d3f039152` y `ev_3e802fd28f2b15`.

```sh
rea inspect-artifact "$(command -v blender)" --json
ui=/usr/share/blender/scripts/startup/bl_ui
for mod in properties_data_grease_pencil properties_grease_pencil_common space_dopesheet space_time; do
  python3 -c 'import py_compile,sys; py_compile.compile(sys.argv[1],sys.argv[2],doraise=True)' "$ui/$mod.py" "$mod.pyc"
  rea inspect-python-pyc "$PWD/$mod.pyc" --detail complete --json > "$mod.pyc.json"
done
blender --background --factory-startup --python-expr 'import bpy; print([list(t.bl_rna.properties.keys()) for t in (bpy.types.GreasePencilv3,bpy.types.GreasePencilFrame,bpy.types.GreasePencilLayer)])'
```

La consulta a Blender en ejecución confirmó propiedades de fotograma, opacidad, colores anterior y posterior e intensidad de papel cebolla. La [línea de tiempo](../src/timeline.js) aplica estas ideas al dibujo de mapa de bits. Cada fotograma tiene su propia pila de capas. La guía superpone los dibujos contiguos en rojo y azul y omite las capas repetidas. Su lienzo está separado del contenido guardado. Se puede ajustar la exposición de cada dibujo, reordenar, reproducir en bucle o de ida y vuelta y exportar en GIF. Quedan fuera la interpolación vectorial, el rigging, la escena 3D y los archivos .blend.

## Procreate

El [producto oficial](https://procreate.com/procreate) se distribuye en la App Store para iPad. No se dispuso de una instalación de iPadOS ni de un binario de la aplicación. No se emuló Procreate. Con [REA 7.2.0](https://github.com/morluto/rea), una instancia aislada de Chromium y la orden `inspect-web-page --include-accessibility-text` se inventariaron las secciones del [manual web](https://help.procreate.com/procreate/handbook). El inventario enumera las páginas que devolvieron evidencia. Es documentación de las herramientas y los gestos. No acredita que se haya ejecutado o replicado el motor original.

| Área | Qué se implementó en Andcreate |
| --- | --- |
| Galería, acciones y color | Proyectos locales, muestras, selector de color, cuentagotas y exportación |
| Trazos y gestos | Dibujo, difuminado, borrador, presión, zoom, giro y deshacer |
| Capas | Visibilidad, fusión, opacidad, bloqueo alfa y aplicación destructiva de máscaras |
| Texto, guías y formas | Texto rasterizado, cuadrícula, simetrías, líneas, rectángulos y elipses |
| Selección y transformación | Lazo, rectángulo y elipse. Copiar, cortar, trasladar, rotar y escalar |
| Ajustes | Brillo, contraste, saturación, tono, inversión y desenfoque |
| Animación | La exportación por capas de la versión 1.0 sigue disponible junto a la nueva línea de tiempo |
| Otras secciones | Sin pintura 3D, asistente de páginas, deformación avanzada ni editor completo de pinceles |

## ibis Paint X

Se examinó estáticamente el paquete gratuito de Android `jp.ne.ibis.ibispaintx.app`, versión 9.2.3, código 902030606, obtenido del catálogo de Aptoide. La firma se verificó con apksigner. No se ejecutó el paquete. La versión analizada es histórica.

- SHA-256 del APK `e4772e4e0294539afd2e0a9c1a553ab44cb8b24ed8fcf6c72483483b49e274a3`
- SHA-256 del certificado `c22440bac71bef2a17b1b7a3d5e78dec069a29f9c2c166a857b71b045e37b37a`
- REA con JADX headless 0.8.0 inspeccionó el manifiesto, los nombres de las clases y los enlaces JNI. Su inventario recorrió los dos DEX, 20 521 clases y 110 170 declaraciones de métodos. Se detectaron cinco bibliotecas nativas. Es un inventario de declaraciones, sin análisis exhaustivo del código interno de cada método.
- La inspección de IbisPaintView, StylusTouch y DigitalStylusAdapter identificó eventos de ciclo de vida, estado anterior y actual del lápiz, orientación y borrador. Andcreate responde a Pointer Events y conserva el trabajo local al pausar la actividad. La respuesta del lápiz depende del dispositivo y su WebView.

### Reproducir el inventario con una copia propia

Con la CLI de REA y su proveedor de Android configurados, asigna la ruta local a la variable APK.

```sh
rea inspect-android-package "$APK"
rea search-android-classes "$APK" jp.ne.ibis --limit 500
rea inspect-android-jni-bindings "$APK"
rea inspect-android-class "$APK" jp.ne.ibis.ibispaintx.app.glwtk.IbisPaintView
rea inspect-android-class "$APK" jp.ne.ibis.ibispaintx.app.glwtk.StylusTouch
rea inspect-android-class "$APK" jp.ne.ibis.ibispaintx.app.jni.DigitalStylusAdapter
```

## Inventario del manual
- [3d-painting](https://help.procreate.com/procreate/handbook/3d-painting) · `ev_bae63c470662`
- [3d-painting/basics](https://help.procreate.com/procreate/handbook/3d-painting/basics) · `ev_5a847839c9ab`
- [3d-painting/import](https://help.procreate.com/procreate/handbook/3d-painting/import) · `ev_4c98e5945654`
- [3d-painting/interface-gestures](https://help.procreate.com/procreate/handbook/3d-painting/interface-gestures) · `ev_cc15b72f48c3`
- [3d-painting/layers](https://help.procreate.com/procreate/handbook/3d-painting/layers) · `ev_7e077ff5840e`
- [3d-painting/lighting-studio](https://help.procreate.com/procreate/handbook/3d-painting/lighting-studio) · `ev_a20d1bf7fbb6`
- [3d-painting/share](https://help.procreate.com/procreate/handbook/3d-painting/share) · `ev_61eab62b2df7`
- [3d-painting/transform](https://help.procreate.com/procreate/handbook/3d-painting/transform) · `ev_17f1fe8c1235`
- [actions](https://help.procreate.com/procreate/handbook/actions) · `ev_7040267b2e38`
- [actions/3d](https://help.procreate.com/procreate/handbook/actions/3d) · `ev_76c59928e5c8`
- [actions/actions-add](https://help.procreate.com/procreate/handbook/actions/actions-add) · `ev_146244522120`
- [actions/actions-canvas](https://help.procreate.com/procreate/handbook/actions/actions-canvas) · `ev_d35ef0d557df`
- [actions/actions-help](https://help.procreate.com/procreate/handbook/actions/actions-help) · `ev_707d284d756d`
- [actions/actions-interface](https://help.procreate.com/procreate/handbook/actions/actions-interface) · `ev_927301457471`
- [actions/actions-preferences](https://help.procreate.com/procreate/handbook/actions/actions-preferences) · `ev_ec0b7a804489`
- [actions/actions-share](https://help.procreate.com/procreate/handbook/actions/actions-share) · `ev_a7e84a0246a3`
- [actions/actions-video](https://help.procreate.com/procreate/handbook/actions/actions-video) · `ev_b8d7fa4a6d01`
- [adjustments](https://help.procreate.com/procreate/handbook/adjustments) · `ev_6f236f6dd9b5`
- [adjustments/adjustments-blur](https://help.procreate.com/procreate/handbook/adjustments/adjustments-blur) · `ev_48559d5c9bc7`
- [adjustments/adjustments-clone](https://help.procreate.com/procreate/handbook/adjustments/adjustments-clone) · `ev_d17ff970e798`
- [adjustments/adjustments-color](https://help.procreate.com/procreate/handbook/adjustments/adjustments-color) · `ev_dd5ff50c3b70`
- [adjustments/adjustments-glitch](https://help.procreate.com/procreate/handbook/adjustments/adjustments-glitch) · `ev_7bd876807a77`
- [adjustments/adjustments-interface](https://help.procreate.com/procreate/handbook/adjustments/adjustments-interface) · `ev_48eb8d080623`
- [adjustments/adjustments-liquify](https://help.procreate.com/procreate/handbook/adjustments/adjustments-liquify) · `ev_4fb8b1df7f7a`
- [adjustments/adjustments-noise](https://help.procreate.com/procreate/handbook/adjustments/adjustments-noise) · `ev_708321e44676`
- [adjustments/adjustments-sharpen](https://help.procreate.com/procreate/handbook/adjustments/adjustments-sharpen) · `ev_eabef2757f00`
- [adjustments/bloom](https://help.procreate.com/procreate/handbook/adjustments/bloom) · `ev_0903ffa39bae`
- [adjustments/chromatic-aberration](https://help.procreate.com/procreate/handbook/adjustments/chromatic-aberration) · `ev_dc3fe1648d14`
- [adjustments/halftone](https://help.procreate.com/procreate/handbook/adjustments/halftone) · `ev_eea7f164e543`
- [animation](https://help.procreate.com/procreate/handbook/animation) · `ev_70599bb846e2`
- [animation/animation-interface](https://help.procreate.com/procreate/handbook/animation/animation-interface) · `ev_590b05ab33d6`
- [animation/animation-options](https://help.procreate.com/procreate/handbook/animation/animation-options) · `ev_f94eb67b2de4`
- [animation/animation-settings](https://help.procreate.com/procreate/handbook/animation/animation-settings) · `ev_44be89d2f692`
- [animation/animation-share](https://help.procreate.com/procreate/handbook/animation/animation-share) · `ev_0091cf5fd801`
- [brushes](https://help.procreate.com/procreate/handbook/brushes) · `ev_e75d9c6c81e5`
- [brushes/brush-library](https://help.procreate.com/procreate/handbook/brushes/brush-library) · `ev_252cc00e4dcb`
- [brushes/brush-studio-settings](https://help.procreate.com/procreate/handbook/brushes/brush-studio-settings) · `ev_5f67fc840587`
- [brushes/brush-studio](https://help.procreate.com/procreate/handbook/brushes/brush-studio) · `ev_f0d9f15f4a33`
- [brushes/brushes-share](https://help.procreate.com/procreate/handbook/brushes/brushes-share) · `ev_cb5a4f5a0bc9`
- [brushes/dual-brush](https://help.procreate.com/procreate/handbook/brushes/dual-brush) · `ev_933117a348f6`
- [brushes/paint-smudge-erase](https://help.procreate.com/procreate/handbook/brushes/paint-smudge-erase) · `ev_13547cb5e4e6`
- [colors](https://help.procreate.com/procreate/handbook/colors) · `ev_12018322ac0a`
- [colors/colors-classic](https://help.procreate.com/procreate/handbook/colors/colors-classic) · `ev_67adf0b3f5a2`
- [colors/colors-disc](https://help.procreate.com/procreate/handbook/colors/colors-disc) · `ev_006416d2d930`
- [colors/colors-harmony](https://help.procreate.com/procreate/handbook/colors/colors-harmony) · `ev_a40bbc615c3c`
- [colors/colors-interface](https://help.procreate.com/procreate/handbook/colors/colors-interface) · `ev_387fbbcf92c1`
- [colors/colors-palettes](https://help.procreate.com/procreate/handbook/colors/colors-palettes) · `ev_4bd057040fa5`
- [colors/colors-profiles](https://help.procreate.com/procreate/handbook/colors/colors-profiles) · `ev_6dc0a2852541`
- [colors/colors-value](https://help.procreate.com/procreate/handbook/colors/colors-value) · `ev_8a143e999e73`
- [gallery](https://help.procreate.com/procreate/handbook/gallery) · `ev_837f5a766df4`
- [gallery/gallery-create](https://help.procreate.com/procreate/handbook/gallery/gallery-create) · `ev_dfd3e470952e`
- [gallery/gallery-file-types](https://help.procreate.com/procreate/handbook/gallery/gallery-file-types) · `ev_024c6a5e84d6`
- [gallery/gallery-import-share](https://help.procreate.com/procreate/handbook/gallery/gallery-import-share) · `ev_d60fd7169e1f`
- [gallery/gallery-organize](https://help.procreate.com/procreate/handbook/gallery/gallery-organize) · `ev_3be174d89a2b`
- [gallery/gallery-preview](https://help.procreate.com/procreate/handbook/gallery/gallery-preview) · `ev_91790e56e668`
- [guides](https://help.procreate.com/procreate/handbook/guides) · `ev_a26e853f8a07`
- [guides/guide-create](https://help.procreate.com/procreate/handbook/guides/guide-create) · `ev_4b857d0810c9`
- [guides/guides-2D](https://help.procreate.com/procreate/handbook/guides/guides-2D) · `ev_72c7847b4dd9`
- [guides/guides-drawing-assist](https://help.procreate.com/procreate/handbook/guides/guides-drawing-assist) · `ev_53198f0b7874`
- [guides/guides-isometric](https://help.procreate.com/procreate/handbook/guides/guides-isometric) · `ev_429e710e2afe`
- [guides/guides-perspective](https://help.procreate.com/procreate/handbook/guides/guides-perspective) · `ev_4c83f97f030f`
- [guides/guides-symmetry](https://help.procreate.com/procreate/handbook/guides/guides-symmetry) · `ev_67f9cb74abfe`
- [guides/quickshape](https://help.procreate.com/procreate/handbook/guides/quickshape) · `ev_34155ce14899`
- [interface-gestures](https://help.procreate.com/procreate/handbook/interface-gestures) · `ev_7525566826bb`
- [interface-gestures/accessibility](https://help.procreate.com/procreate/handbook/interface-gestures/accessibility) · `ev_72d925bcaea1`
- [interface-gestures/copypaste](https://help.procreate.com/procreate/handbook/interface-gestures/copypaste) · `ev_f626b1d896cb`
- [interface-gestures/gestures](https://help.procreate.com/procreate/handbook/interface-gestures/gestures) · `ev_702618d52561`
- [interface-gestures/interface](https://help.procreate.com/procreate/handbook/interface-gestures/interface) · `ev_3a24edd314c7`
- [interface-gestures/keyboard](https://help.procreate.com/procreate/handbook/interface-gestures/keyboard) · `ev_dfbe9137bbaf`
- [interface-gestures/pencil](https://help.procreate.com/procreate/handbook/interface-gestures/pencil) · `ev_5a4d8284a64b`
- [interface-gestures/quickmenu](https://help.procreate.com/procreate/handbook/interface-gestures/quickmenu) · `ev_7c9f329acc77`
- [interface-gestures/widgets](https://help.procreate.com/procreate/handbook/interface-gestures/widgets) · `ev_55a3c0d0d73f`
- [introduction](https://help.procreate.com/procreate/handbook/introduction) · `ev_56ccf01d108a`
- [layers](https://help.procreate.com/procreate/handbook/layers) · `ev_243805200ec3`
- [layers/layers-blend](https://help.procreate.com/procreate/handbook/layers/layers-blend) · `ev_1dcb2e91190c`
- [layers/layers-create](https://help.procreate.com/procreate/handbook/layers/layers-create) · `ev_2eafbf5d15ee`
- [layers/layers-interface](https://help.procreate.com/procreate/handbook/layers/layers-interface) · `ev_cdc79e26a8ee`
- [layers/layers-mask](https://help.procreate.com/procreate/handbook/layers/layers-mask) · `ev_11d8ff09d6e8`
- [layers/layers-options](https://help.procreate.com/procreate/handbook/layers/layers-options) · `ev_7c8e0ce3524c`
- [layers/layers-organize](https://help.procreate.com/procreate/handbook/layers/layers-organize) · `ev_fb88017f5f7d`
- [layers/layers-share](https://help.procreate.com/procreate/handbook/layers/layers-share) · `ev_253573e09719`
- [page-assist](https://help.procreate.com/procreate/handbook/page-assist) · `ev_6bed0b70da51`
- [page-assist/interface](https://help.procreate.com/procreate/handbook/page-assist/interface) · `ev_e33cb51796df`
- [page-assist/options](https://help.procreate.com/procreate/handbook/page-assist/options) · `ev_0e7e1fc7e08a`
- [page-assist/organize](https://help.procreate.com/procreate/handbook/page-assist/organize) · `ev_71992b4474b9`
- [selections](https://help.procreate.com/procreate/handbook/selections) · `ev_205988e12b61`
- [selections/selections-advanced](https://help.procreate.com/procreate/handbook/selections/selections-advanced) · `ev_5cbb20da2787`
- [selections/selections-automatic](https://help.procreate.com/procreate/handbook/selections/selections-automatic) · `ev_ef01f11515fc`
- [selections/selections-freehand](https://help.procreate.com/procreate/handbook/selections/selections-freehand) · `ev_992a3b3bd933`
- [selections/selections-interface](https://help.procreate.com/procreate/handbook/selections/selections-interface) · `ev_f065410e9cb5`
- [selections/selections-settings](https://help.procreate.com/procreate/handbook/selections/selections-settings) · `ev_bbeded94f42f`
- [selections/selections-shape](https://help.procreate.com/procreate/handbook/selections/selections-shape) · `ev_b1f52fcb7b18`
- [text](https://help.procreate.com/procreate/handbook/text) · `ev_c924af154a59`
- [text/text-edit](https://help.procreate.com/procreate/handbook/text/text-edit) · `ev_cc4dcacafbe7`
- [text/text-fonts](https://help.procreate.com/procreate/handbook/text/text-fonts) · `ev_a43eb66a0b60`
- [text/text-interface](https://help.procreate.com/procreate/handbook/text/text-interface) · `ev_55043ba8ae71`
- [transform](https://help.procreate.com/procreate/handbook/transform) · `ev_6124abbd7960`
- [transform/snapping](https://help.procreate.com/procreate/handbook/transform/snapping) · `ev_9a07ed9af81b`
- [transform/transform-distort](https://help.procreate.com/procreate/handbook/transform/transform-distort) · `ev_3c32ceaa98bb`
- [transform/transform-freeform](https://help.procreate.com/procreate/handbook/transform/transform-freeform) · `ev_c8dd57881540`
- [transform/transform-interface-gestures](https://help.procreate.com/procreate/handbook/transform/transform-interface-gestures) · `ev_2a3d20bcb765`
- [transform/transform-interpolate](https://help.procreate.com/procreate/handbook/transform/transform-interpolate) · `ev_e0dae8be8bd7`
- [transform/transform-uniform](https://help.procreate.com/procreate/handbook/transform/transform-uniform) · `ev_335fe38a898b`
- [transform/transform-warp](https://help.procreate.com/procreate/handbook/transform/transform-warp) · `ev_252b2441e3f6`
