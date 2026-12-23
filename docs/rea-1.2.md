# Investigación de herramientas · Andcreate 1.2.0

El [registro de 212 análisis](evidencias-1.2.csv) contiene las operaciones de [REA 7.2.0](https://github.com/morluto/rea), los identificadores de evidencia y las huellas SHA-256 cuando la entrada era un archivo o directorio. Los enlaces de las páginas web identifican la versión consultada de forma aproximada, pues su contenido cambia. El registro omite los archivos originales, el código de terceros y los datos de sesión. Los identificadores son locales y pueden cambiar al repetir una operación en otro entorno.

La presencia de un nombre en un ejecutable permite localizar una función. Hace falta probarla para verificar el resultado, la interacción y los valores exactos de sus parámetros. La [comparación](cobertura.md) distingue entre lo observado en las fuentes y las funciones que se han implementado y probado en Andcreate.

## Doodraw

Se examinó el [instalador de Windows](https://doodraw.com/download/windows/) y el ejecutable DooDraw.exe de su paquete NSIS. Se inspeccionaron el formato PE, sus cadenas y la estructura de cuatro módulos web comprimidos con Brotli dentro de la distribución Tauri. Se identificaron 37 ajustes de pincel y referencias a oscilación, partículas, lluvia, hierba, rayos, mariposas y velocidad. La búsqueda de modelos sueltos en formatos usuales como OBJ, GLB, glTF o FBX no encontró archivos reutilizables. Esto no descarta recursos integrados o generados en tiempo de ejecución.

Andcreate genera sus propios motivos y anima coordenadas en función del tiempo, la posición dentro del trazo y una semilla. Los 37 ajustes combinan puntas y movimiento. Las mallas de ejemplo se construyen en [scene.js](../src/scene.js). No se redistribuyen los pinceles, modelos, imágenes ni módulos de Doodraw.

## Clip Studio Paint

Se descargó el [instalador oficial 5.2.2 de Windows](https://vd.clipstudio.net/clipcontent/paint/app/522/CSP_522w_setup.exe) y se extrajo el ejecutable de 64 bits con las herramientas de InstallShield. Se analizó su formato y se leyeron cadenas de al menos 10 caracteres en 20 intervalos del archivo de 105 501 080 bytes. El sufijo @ del registro indica el desplazamiento inicial en bytes. Aparecen PWPerspectiveRulerTool, PWLiquifyTool y PW3DModelDataLoader. Se contrastaron ocho secciones del [manual](https://help.clip-studio.com/en-us/First_Topic.htm) sobre herramientas, perspectiva, vectores, figuras, licuado, color, webtoons y animación. Se implementaron una guía de perspectiva, desplazamiento local de píxeles, edición de trazos y figuras propias. No se ejecutó una sesión de pago.

## Photoshop e Illustrator

Se inspeccionó la interfaz pública de [Photoshop en la web](https://photoshop.adobe.com/) y la estructura de cinco módulos públicos de esa aplicación relacionados con importación, capas, licuado y filtros. Se revisaron la guía de escritorio y las páginas de niveles, curvas y balance de color de Adobe. En Andcreate se añadieron clonación, licuado, niveles, gamma, una curva de un parámetro y compensación RGB. La inspección no abarca el binario de Photoshop para escritorio.

Para [Illustrator](https://helpx.adobe.com/illustrator/desktop.html) se consultó la guía pública. El método de Andcreate conserva datos del trazo y regenera el área visible con Canvas 2D. No se analizó el motor interno de Illustrator.

## Blender 4.3.2 para Linux

Se examinó el ejecutable de Blender instalado. Se compiló el Python instalado en archivos pyc locales para que REA pudiera examinar los 76 módulos de bl_ui y los 9 módulos Python de la raíz del complemento Cycles. Se revisaron cadenas de 81 cabeceras de los directorios closure y svm del núcleo de Cycles, incluidos los componentes de reflexión difusa. Los hash de los pyc dependen del intérprete y de la ruta de origen.

También se lanzó Blender en segundo plano con la configuración de fábrica y se enumeraron los operadores públicos de bpy.ops, los tipos ShaderNode y GreasePencil y las propiedades de escena de Cycles. El [inventario por grupo](blender-inventario.csv) contiene 2556 entradas de distinta naturaleza en 78 grupos, entre ellas 108 operadores de grease_pencil, 104 tipos ShaderNode y 102 propiedades de Cycles. No equivale a ejecutar cada operador ni a cubrir cada combinación de opciones.

Se tomó como referencia la separación entre trazos, objetos y escena. El renderizador propio de Andcreate proyecta triángulos ordenados por profundidad, calcula brillo y color por cara y combina las capas con una luz común. No implementa el trazador de rayos Cycles ni ejecuta sus nodos.

## Krita y otras referencias

Se examinó el [paquete de Krita de escritorio 5.2.9 para Debian](https://deb.debian.org/debian/pool/main/k/krita/krita_5.2.9+dfsg-1+deb13u1_amd64.deb) con inspect-deb-package y el ejecutable ELF con inspect-artifact. Se localizaron 14 módulos de motor de pincel. Se consultó la [guía de ibis Paint](https://ibispaint.com/lecture/index.jsp?lang=en). La [investigación previa](rea.md) describe por separado Krita para Android, ibis Paint X, el manual de Procreate y el estudio inicial de animación.

## Cómo repetir las comprobaciones

Ejemplos con copias locales obtenidas de sus distribuidores. Para las páginas web se utilizó un navegador aislado con las páginas públicas abiertas.

```sh
rea inspect-artifact "$EJECUTABLE" --detail complete --json
rea inspect-file-strings "$EJECUTABLE" --min-length 10 --detail complete --json
rea analyze-javascript-application "$MODULOS" --semantic-analysis structure-only --detail complete --json
rea inspect-web-page "$CDP_LOCAL" "$PESTANA" --include-accessibility-text --detail complete --json
rea inspect-deb-package "$DEB" --max-data-bytes 180000000 --detail complete --json
rea inspect-python-pyc "$PYC" --detail complete --json
```

Cada paquete puede cambiar de versión. Para cotejar una entrada comprueba primero el SHA-256 del archivo y la operación. Las pruebas propias del editor se describen en el [README](../README.md).
