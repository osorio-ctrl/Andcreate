# Andcreate

Estudio de dibujo gratuito e independiente para Android. Funciona sin conexión y sin cuenta. Puedes guardar una copia de un proyecto con todas sus capas en un espacio privado de Supabase.

**[Descargar Andcreate.apk](https://github.com/osorio-ctrl/Andcreate/raw/refs/heads/main/dist/Andcreate.apk)** · [Versiones y sumas de comprobación](https://github.com/osorio-ctrl/Andcreate/releases) · [Alcance y referencias de REA](docs/rea.md)

<img alt="Editor de Andcreate en tableta con un paisaje al atardecer y seis capas" src="docs/tableta.png" width="780">

## Empezar

Usa Android 9 o posterior con Android System WebView actualizado. Descarga la APK de este repositorio y ábrela con el instalador de Android. Si el sistema lo solicita, autoriza al navegador o gestor de archivos que hayas usado para abrirla.

- Toca **+** para crear un lienzo. La primera vez se abre un paisaje de ejemplo con una capa vacía para practicar.
- Toca el pincel activo para elegir entre ocho puntas y ajustar la estabilización. La presión, la inclinación y el borrador del lápiz dependen del dispositivo.
- Arrastra dos dedos para desplazar, pellizca para ampliar y gira para rotar. Toca con dos dedos para deshacer y con tres para rehacer.
- En **Capas**, toca la capa activa para cambiar su nombre, opacidad, modo de fusión, orden o bloqueo alfa. Aplicar una máscara modifica la capa inferior y consume la superior.
- En **Más** encontrarás formas, texto, lazo, transformación, filtros, simetría y animación. Cada capa visible es un fotograma, en orden de abajo arriba. El GIF se exporta con un máximo de 1080 píxeles en el lado largo.
- Toca el nombre del proyecto para entrar en la galería. El guardado en el dispositivo es automático. **Exportar** permite guardar PNG, JPEG o un archivo editable `.andcreate`. Antes de borrar los datos o desinstalar, exporta tus proyectos o guarda copias en la nube.

El lienzo admite hasta 4096 píxeles por lado y 8,5 megapíxeles en total. El máximo de capas depende del área y llega a 32. La memoria disponible puede imponer límites menores. La aplicación no abre archivos `.procreate` ni reproduce todas las funciones de otros editores.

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

El resultado es `build/Andcreate.apk`. Para las pruebas del editor, instala Python con Playwright y Chromium, ejecuta `npm run web` y después `python tests/editor.py`. Las licencias de las dependencias figuran en [NOTICES](assets/NOTICES.txt).

## Actualizaciones

Al abrir la app, Andcreate consulta como máximo una vez al día la última versión estable publicada en GitHub tras una comprobación exitosa. También puedes comprobarla desde la galería. Una versión nueva se descarga automáticamente y se comprueban el paquete, la versión y la firma. Android muestra el aviso de instalación y puede pedir permiso para instalar desde Andcreate.

Para publicar otra versión, incrementa versionCode y versionName, conserva la misma clave de firma y crea una publicación estable con etiqueta `vX.Y.Z` y el archivo firmado en `dist/Andcreate.apk` dentro de la etiqueta. Si se adjunta `Andcreate.apk` directamente a la publicación, se descarga ese adjunto. Para regenerar el archivo de verificación usa `cd dist && sha256sum Andcreate.apk > Andcreate.apk.sha256`. Una compilación firmada con otra clave no puede actualizar la original. Las bifurcaciones deben adaptar la constante REPO y usar un identificador de paquete y un proveedor de archivos propios.

## Recuperación y versión para navegador

Desde la versión 1.0.1, si se cierra el proceso de Android System WebView, la app puede mostrar un lienzo básico nativo. Guarda un solo boceto separado y permite exportarlo como PNG. Pulsa **Editor** para volver a intentar abrir la galería. Un fallo puede interrumpir el último trazo antes de que se guarde.

Para generar el editor en un único archivo HTML, ejecuta `npm run web` y `node browser.mjs`. El archivo `build/Andcreate.html` se puede servir desde localhost o HTTPS. Cada navegador conserva sus propios datos locales. Intercambia proyectos con la opción de exportación e importación. Las actualizaciones de la APK solo están disponibles en Android.
