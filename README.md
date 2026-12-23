# Andcreate

Estudio gratuito de dibujo y animación 2D para Android. Funciona sin conexión y sin cuenta. Puedes guardar copias privadas de los dibujos y sus fotogramas en Supabase.

**[Descargar la APK](https://github.com/osorio-ctrl/Andcreate/raw/refs/heads/main/dist/Andcreate.apk)** · [Versiones y sumas de comprobación](https://github.com/osorio-ctrl/Andcreate/releases) · [Funciones y límites](docs/cobertura.md) · [Análisis con REA](docs/rea-1.2.md)

<img alt="Andcreate en tableta con dos nubes animadas y el panel de capas a la derecha" src="docs/tableta.png" width="820">

## Dibujar

Usa Android 9 o posterior con Android System WebView actualizado. Descarga la APK y ábrela con el instalador de Android. Si el sistema lo solicita, autoriza al navegador o gestor de archivos que hayas usado para abrirla.

- **+** crea un lienzo. La primera vez se abre un paisaje editable con una capa vacía para practicar.
- **Pincel** abre las 18 puntas al volver a tocarlo. En **Animados** hay 37 ajustes con vista previa. En **Movimiento** puedes cambiar la fuerza y los ciclos. Marca tus favoritas con la estrella. Ajusta espaciado, densidad, ángulo y suavizado. La presión, la inclinación y el borrador del lápiz dependen del dispositivo.
- **Crear sello** guarda la silueta de la capa activa. Dibuja la forma en una capa transparente o importa una imagen con transparencia. El sello se conserva en este dispositivo hasta reemplazarlo.
- **Capas** permite cambiar orden, nombre, opacidad, fusión y bloqueo alfa de la capa activa. Aplicar una máscara modifica la capa inferior y consume la superior.
- **⋯** reúne difuminar, clonar, licuar, niveles, curvas, degradados, formas, texto, lazo, transformación, guías, simetría, histograma, paleta y efectos. Previsualiza el efecto y pulsa Aplicar para modificar la capa activa. Puedes deshacerlo.
- **Solo lienzo** oculta las herramientas y deja un botón para volver debajo del dibujo. También se activa y desactiva con un toque de cuatro dedos o la tecla F. Usa dos dedos para mover, girar o ampliar. Toca con dos para deshacer y con tres para rehacer.
- **A** abre la galería. El guardado local es automático. Antes de desinstalar o borrar datos, exporta los proyectos o guarda copias en la nube.

<p><img alt="Dibujo en móvil" src="docs/movil.png" width="30%"> <img alt="Pinceles animados" src="docs/animados.png" width="30%"> <img alt="Movimiento independiente de una nube" src="docs/objeto.png" width="30%"></p>

### Ampliar sin perder nitidez

El editor conserva el recorrido, el tamaño y la presión de los nuevos trazos compatibles. Al acercar con dos dedos, vuelve a dibujar la zona visible hasta un 6400 %. Usa **Cubo → Editar trazos** para cambiar color, grosor y posición. Guarda una copia de la capa antes de aplicar filtros, difuminar o fusionar. Las operaciones sobre píxeles, fotos y capas antiguas tienen la resolución de la imagen. [Detalles de la prueba y límites](docs/cobertura.md).

## Escena · Nubes

Abre **+ → Escena · Nubes**. Selecciona una nube en Capas y toca el **cubo → Objeto**. Prueba a variar Recorrido X y Ciclos. Aplica los cambios. Luego abre **Luz y tiempo** y desplaza la luz para ver el efecto en ambas nubes y el paisaje. Cada capa puede moverse por separado. En **Añadir modelo** puedes elegir entre ocho figuras o cargar una malla OBJ.

[Proyecto editable](https://github.com/osorio-ctrl/Andcreate/raw/refs/heads/main/docs/Nubes.andcreate) · [Vídeo de seis segundos](https://github.com/osorio-ctrl/Andcreate/raw/refs/heads/main/docs/Nubes.mp4)

## Animar

1. Toca la **claqueta**. El dibujo actual se convierte en el primer fotograma, con todas sus capas.
2. Pulsa **+** en la tira para empezar en blanco o **Duplicar** para continuar sobre una copia. Los círculos superpuestos muestran el fotograma anterior en rojo y el siguiente en azul. La guía se excluye al exportar.
3. Toca la miniatura actual para ajustar su duración, cambiar el orden o eliminarla. Ajusta la velocidad de 1 a 30 fps y activa **Ida y vuelta** si quieres invertir el recorrido al final.
4. Pulsa **▶** para reproducir. **Exportar** guarda la animación como GIF o el fotograma actual como PNG o JPEG. Elige **Proyecto** para seguir editando las capas y los tiempos en otro dispositivo. El GIF por capas sigue disponible.
5. Para un vídeo con audio usa **Cubo → Añadir sonido** y luego **Exportar → Más formatos**. Elige un contenedor disponible en tu dispositivo. [Imágenes, vídeo, sonido y geometría](docs/cobertura.md#salidas-y-límites).

[Descargar Estrella fugaz, proyecto editable](https://github.com/osorio-ctrl/Andcreate/raw/refs/heads/main/docs/Estrella.andcreate) · [Ver el GIF](docs/Estrella.gif)

Entra en la galería y pulsa **Abrir archivo** para importar el ejemplo de 19 fotogramas. Los fondos repetidos se guardan una sola vez por proyecto. El editor lee también los dibujos de la versión 1.0.

### Límites

El editor admite hasta 120 fotogramas y 48 intervalos de exposición por fotograma. El lienzo admite hasta 4096 píxeles por lado y 8,5 megapíxeles en total. El máximo de capas por fotograma depende del área y llega a 32. El GIF tiene un máximo de 1080 píxeles en el lado largo y usa fondo blanco si se desactiva el fondo. La importación local admite hasta 64 MB. La memoria y la velocidad del dispositivo pueden limitar la reproducción y la exportación. Andcreate usa sus propios pinceles y módulos. No abre proyectos de Procreate, Krita o Blender ni carga sus complementos.

## Nube opcional

Abre la nube, inicia sesión y elige **Subir copia del proyecto**. Cada subida crea una versión independiente de hasta 32 MiB. Recuperar una copia crea un dibujo nuevo en la galería. Cerrar sesión mantiene los archivos locales. El acceso a la nube requiere Internet y depende de la cuota del proyecto Supabase.

El cliente incluye correo y contraseña. Supabase exige confirmar el correo y su servicio predeterminado restringe destinatarios. Para registros públicos es necesario [configurar un servidor SMTP](https://supabase.com/docs/guides/auth/auth-smtp). El inicio con Google se muestra al habilitar el proveedor en Supabase y configurar el retorno `andcreate://login`. Esta configuración está pendiente. El almacenamiento privado utiliza políticas por identificador de usuario. No es cifrado de extremo a extremo.

Para una instalación independiente, crea tu proyecto en Supabase, aplica el SQL de `supabase/migrations` una sola vez y cambia la URL y la clave **publicable** en `src/cloud.js`, el dominio permitido en `assets/index.html` y la constante AUTH en `src/Studio.java`. No pongas secretos en la APK. Puedes verificar el aislamiento en un proyecto de pruebas con `tests/storage.sql`, que usa una transacción con reversión.

## Compilar y probar

Necesitas JDK 17, Node 22 o posterior, zip y Android SDK con la plataforma 35 y Build Tools 35.0.0. Define ANDROID_HOME y usa un almacén PKCS12 propio fuera del repositorio.

```bash
npm ci
export SIGN_STORE="$HOME/andcreate.p12"
read -rsp 'Contraseña de firma ' SIGN_PASS
export SIGN_PASS
# Solo la primera vez, si todavía no tienes clave
keytool -genkeypair -alias andcreate -dname "CN=Andcreate" -keyalg RSA -keysize 3072 -validity 12000 -storetype PKCS12 -keystore "$SIGN_STORE" -storepass:env SIGN_PASS
npm run build
unset SIGN_PASS
```

El resultado es `build/Andcreate.apk`. Para las pruebas del editor, instala Python con Playwright, Pillow, Chromium y FFprobe. Ejecuta `npm run web`, `python tests/editor.py`, `python tests/animation.py` y `python tests/scene.py`. Se comprueban el dibujo, los gestos, los archivos, el GIF, la separación de capas y la ubicación de los controles en siete tamaños de pantalla. Las licencias de las dependencias figuran en [NOTICES](assets/NOTICES.txt).

## Actualizaciones

Al abrir la app, Andcreate consulta como máximo una vez al día la última versión estable publicada en GitHub tras una comprobación exitosa. También puedes comprobarla desde la galería. Una versión nueva se descarga automáticamente y se comprueban el paquete, la versión y la firma. Android muestra el aviso de instalación y puede pedir permiso para instalar desde Andcreate.

Para publicar otra versión, incrementa versionCode y versionName, conserva la misma clave de firma y crea una publicación estable con etiqueta `vX.Y.Z` y el archivo firmado en `dist/Andcreate.apk` dentro de la etiqueta. Si se adjunta `Andcreate.apk` directamente a la publicación, se descarga ese adjunto. Para regenerar el archivo de verificación usa `cd dist && sha256sum Andcreate.apk > Andcreate.apk.sha256`. Una compilación firmada con otra clave no puede actualizar la original. Las bifurcaciones deben adaptar la constante REPO y usar un identificador de paquete y un proveedor de archivos propios.

## Recuperación y versión para navegador

En el emulador Android 14 con WebView 113 se verificó la recuperación en Boceto. La prueba del editor avanzado se hizo en Chromium. Si falla Android System WebView, la app puede mostrar **Boceto**, un modo nativo básico que guarda una secuencia local separada de la galería. Permite dibujar, duplicar, ver el dibujo anterior y reproducir hasta 12 fotogramas a 6 fps. Exporta PNG o GIF de 384 × 480. Desde la versión 1.1.1, si el proceso de Android se cierra mientras el editor inicia, vuelve a abrir Andcreate para entrar en Boceto. Pulsa **Editor** para reintentar el inicio completo o **⋯** para buscar actualizaciones. Un fallo puede interrumpir el último trazo antes de que se guarde.

Para generar el editor en un único archivo HTML, ejecuta `npm run web` y `node browser.mjs`. El archivo `build/Andcreate.html` se puede servir desde localhost o HTTPS. Cada navegador conserva sus propios datos locales. Intercambia proyectos con la opción de exportación e importación. Las actualizaciones de la APK solo están disponibles en Android.

Para verificar el codificador GIF nativo con un lector independiente del JDK, ejecuta estos dos comandos desde la raíz del proyecto.

```sh
javac -d build/tests src/SketchGif.java tests/SketchGifTest.java
java -cp build/tests io.github.osorioctrl.andcreate.SketchGifTest
```
