# Alcance comprobado · Andcreate 1.2.0

**La cobertura es parcial en las ocho aplicaciones.** La tabla resume funciones concretas y diferencias conocidas. No se han ensayado todas las opciones de cada producto ni se ha certificado equivalencia visual o de archivos. Los [métodos y las fuentes](rea-1.2.md) indican dónde hubo acceso al programa, a un paquete o solo a la documentación.

| Referencia | Disponible en Andcreate | Diferencias importantes |
| --- | --- | --- |
| Procreate para iPad | Dibujo por presión, gestos, favoritos, sellos, capas, máscaras aplicadas, lazo, guías y animación | Se consultó el manual. Faltan Brush Studio completo, importación de .brushset y .procreate, pintura de texturas 3D y grabación del proceso. |
| ibis Paint de pago | Estabilización, simetría, tramas, guías, filtros, color y dibujo táctil | Se examinó ibis Paint X y la guía pública. Sin verificación de la suscripción, sus materiales o el catálogo íntegro de efectos. |
| Doodraw | 37 ajustes animados propios, control de fuerza y ciclos, motivos que se mueven después de levantar el lápiz | Las puntas, los motivos y los modelos se generan en Andcreate. No se han validado las fórmulas, el aspecto exacto o todos los recursos originales. |
| Clip Studio Paint 5.2.2 | Guía de perspectiva, licuado, ajustes por trazo, maniquí rígido, OBJ, capas y animación | La perspectiva sirve de guía. Faltan reglas magnéticas completas, articulación de figuras, producción multipágina y archivos .clip. |
| Krita de escritorio 5.2.9 | 18 puntas base, sello, repetición de bordes, varios tipos de textura, modos de fusión y OpenRaster de salida | Sin carga de complementos de escritorio, archivos .kra o motores de pincel de Krita. No reproduce su gestión completa de color. |
| Illustrator | Trazos regenerados al ampliar, formas y texto, SVG mixto, ajustes de grosor, color y posición | Faltan edición de nodos Bézier, operaciones booleanas generales, mallas de degradado y formato .ai. |
| Photoshop | Clonación, licuado, niveles, gamma, curva RGB, balance, PSD de salida con capas de píxeles | La curva tiene un control. Sin objetos inteligentes, capas de ajuste persistentes, importación PSD editable ni complementos de escritorio. |
| Blender 4.3.2 | Capas, movimiento cíclico, fotogramas, ocho mallas, OBJ, orientación, materiales y luz común | Sin Cycles, trazado de rayos, sombras físicas entre objetos, grafo de nodos, rigging, simulación, modelado de malla ni importación .blend. |

## Qué conserva el zoom

Un trazo nuevo de tinta guarda posiciones, radios y ajustes. Al ampliar se vuelve a dibujar la zona visible según la densidad de la pantalla. El límite del editor es 6400 % y el búfer de detalle usa hasta unos 5,2 megapíxeles. El zoom no añade detalle a una foto, una capa antigua, un sello de mapa de bits o una capa ya procesada como imagen. Algunas puntas, como Píxel, producen bordes cuadrados a propósito.

**Para conservar la nitidez**, guarda el proyecto .andcreate. Separa las fotos y los trazos en capas diferentes y duplica la capa antes de difuminar, aplicar filtros, rellenar, fusionar, licuar o transformar sus píxeles. Usa la posición del objeto en Escena para desplazarlo conservando los trazos.

## Salidas y límites

| Grupo | Formatos | Alcance |
| --- | --- | --- |
| Proyecto | .andcreate | Conserva capas, trazos aún editables, escena, fotogramas y sonido. |
| Imagen | PNG, JPEG, WebP, BMP, TIFF | Imagen fija. PNG ×2 vuelve a dibujar la geometría con un máximo de 16,8 MP de salida. |
| Documento | SVG, PDF, PSD, ORA | SVG conserva trazados de tinta simple, formas y texto compatibles. Incrusta imágenes para capas complejas y para la escena iluminada. PDF lleva una imagen. PSD y ORA guardan capas rasterizadas del fotograma actual. La luz global se incluye en la vista compuesta y puede cambiar al recomponer las capas en otro editor. |
| Movimiento | GIF, APNG, ZIP con PNG y tiempos | Sin pista de audio. La secuencia ZIP incluye tiempos.json. APNG y ZIP limitan los datos comprimidos a 96 MB aproximadamente. |
| Vídeo | MP4, WebM, MOV, MKV, MPEG-TS | Una pista de sonido opcional. El códec de vídeo se elige según el dispositivo y el contenedor. |
| Audio | WAV, Ogg, AAC, FLAC, MP3 | Requiere añadir sonido a la escena. Se admite una pista de entrada de hasta 8 MB y tres minutos. |
| Geometría | OBJ | Malla de la capa activa. Entrada de hasta 3 MB, 20 000 vértices y 6000 triángulos. Sin materiales externos, texturas ni esqueletos. |

Las salidas de movimiento y vídeo limitan el lado largo a 1080 píxeles. La memoria y los códecs de cada equipo condicionan las opciones. No hay compatibilidad universal con contenedores, perfiles, metadatos o archivos nativos.

## Pruebas de esta entrega

- En Chromium se ensayaron controles en siete tamaños, presión, gestos, deshacer, proyectos antiguos, edición de trazo, los 37 ajustes animados, reproducción, ocho modelos, ida y vuelta de una pirámide OBJ y la escena Nubes. La prueba al 6400 % con densidad 2 midió tres píxeles de color intermedio en una columna que cruza ambos bordes de una diagonal de tinta de 3 px. Es una muestra de control.
- Se leyeron imágenes con Pillow, la estructura SVG y ORA con analizadores XML y los archivos ZIP con un lector independiente. FFprobe verificó los fotogramas de cinco vídeos con sonido y la decodificación de cinco salidas de audio. Las comprobaciones del PDF se limitan a su estructura básica. No se ensayaron estos documentos dentro de las aplicaciones comerciales.
- En el emulador Android 14 x86_64 se instaló la APK firmada sobre la anterior. El proceso de Android System WebView 113 terminó con SIGTRAP. Se comprobó que Boceto recuperó el dibujo y guardó un trazo nuevo tras reiniciar. Boceto usa mapas de bits, una galería separada y exportación PNG/GIF. La prueba del editor avanzado y sus códecs en un teléfono físico queda pendiente.
