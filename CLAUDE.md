# CLAUDE.md — Generador de Proformas GV Mármol

## Qué es

Aplicación web estática (sin servidor ni base de datos) para crear las proformas de **GV Mármol** dictando por voz. El usuario dicta (o pega un mensaje de WhatsApp), la app interpreta el texto, arma la proforma, recalcula todo y genera el PDF tamaño Carta con el formato que antes se hacía en Word.

Idioma de la interfaz, del código de dominio y de los documentos: **español (Ecuador)**.

**Usuario principal: el dueño, de 65 años, solo y desde el celular.** Por eso:
- Una sola pregunta por pantalla (pasos guiados), letra base 19 px, botones de 56–84 px de alto, nada de texto gris claro.
- Tocar antes que escribir: opciones en botones grandes (`MATERIALES`, `TRABAJOS`, `AREAS_RAPIDAS` en `js/app.js`), micrófono al lado de cada campo de texto.
- Enviar = un toque: el PDF se arma en el teléfono y se comparte con `navigator.share` (WhatsApp). Nada de diálogos de impresión.
- Todo cambio de interfaz se prueba a 375 px de ancho y debe seguir siendo así de simple. Lo avanzado va en "Más opciones" o en Ajustes.

**Colores**: solo los de la proforma original (sacados del PDF de Word): azul del logo `#375f92`, azul del e-mail `#4f81bc`, grises de tabla `#a0a0a0` / `#e3e3e3`, negro y blanco. No introducir otros colores de marca (el rojo `#b3261e` solo para errores y borrar).

Repositorio: https://github.com/avegac1996/proformasgvmarmol (público; se publica con GitHub Pages desde `main`).

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Página única. Carga `js/parser.js`, `js/pdf.js` y `js/app.js` sin bundler. |
| `css/estilos.css` | Diseño celular primero, colores de la proforma. Clases `.h-*` = vista previa de la hoja (816 px, se escala para caber). |
| `js/parser.js` | `ProformaParser.interpretar(texto)` → proforma. UMD: navegador y Node. Sin dependencias. |
| `js/pdf.js` | `ProformaPDF.generar(proforma, config, imagenes)` → `Uint8Array` del PDF Carta. Escrito a mano: Helvetica estándar con WinAnsiEncoding (tildes, ñ), tabla de anchos AFM para partir líneas, imágenes JPEG (firma, logo), salto de página. UMD. |
| `js/vista.js` | `ProformaVista.pintar(contenedor, ProformaPDF.construir(...))`: dibuja en `<canvas>` las mismas instrucciones del PDF. La vista previa ES el PDF; no hay una maqueta HTML aparte. |
| `js/app.js` | Pantallas: `inicio`, `paso` (constantes `PASO_*`: 1 cliente, 2 material + color opcional (+ propios), 3 descripción editable + descripciones guardadas + trabajos, 4 qué incluye, 5 medidas, 6 tiempo de entrega), `revisar`, `dictar`, `ajustes`. Micrófono (Web Speech API, `es-EC`), `localStorage`, envío por `navigator.share`, Google Drive. |
| `img/firma.png` | Firma de Gustavo Vega sacada de los PDF originales (144×47 px), redibujada a 8× con umbral suave (bordes limpios, sin pixelado), tinta azul oscuro #182848, fondo transparente. Se usa por defecto; Ajustes permite cambiarla o quitarla (`config.sinFirma`). |
| `drive/Codigo.gs` | Google Apps Script que el usuario instala en su cuenta: guarda el PDF (recibido en base64) y el JSON de cada proforma en una carpeta de Drive. |
| `tests/` | `parser.test.js` y `pdf.test.js` con `node:test` (`npm test`). |

Un cambio de diseño de la proforma se hace solo en `construir()` de `js/pdf.js`; si se usa una instrucción PDF nueva, agregarla también al intérprete de `js/vista.js`.

Diseño actual del PDF: franja azul, logo (óvalo) + "PROFORMA / N.º" a la derecha, materiales (`servicios`) y trabajos (`especialidades`) + contacto, título que SIEMPRE empieza con "PROFORMA DE …", recuadro (azul claro) con Atención/Cliente y **Fecha**, descripción y debajo "Incluye: …", tabla con encabezado azul y filas alternas, total en recuadro azul, condiciones (forma de pago, **tiempo aproximado de entrega**, nota) + firma, pie con contacto. El tiempo de entrega va abajo, como en la original, no en el recuadro. Líneas de precio fijo muestran "Global" y "—".

Comandos:
- Pruebas: `npm test`
- Servir en local: `python -m http.server 8765` (configurado en `.claude/launch.json` como `proformas`).

## Formato de la proforma (tomado de las proformas originales en Word)

1. Encabezado: logo (óvalo gris "GV MÁRMOL") + servicios (Granito, Grano Lavado, Mármol, Porcelanato); dirección, teléfonos, e-mail, RUC.
2. Título: `PROFORMA DE <TRABAJO>` en mayúsculas.
3. `Cliente:` (opcional, empresa o conjunto), `Atención:` (con tratamiento: Arq., Sr., Sra., Ing.), `Fecha:` en letras (`12 de agosto de 2026`), número `Proforma N.º 0001`.
4. Descripción + "Incluye: materiales, transporte y mano de obra".
5. Tabla: Área | Cantidad | Valor por ml (o m²) | Subtotal. Con varios materiales: una sección por material.
6. Total (o un total por opción si son alternativas).
7. Nota fija + tiempo aproximado de entrega (por defecto 7 días).
8. Forma de pago: 70% inicio de obra / 30% contra entrega (editable).
9. Firma del contratista (Gustavo Vega). La imagen de la firma la sube el usuario en Ajustes; **nunca se sube al repositorio**.

Los datos de la empresa están en `CONFIG_INICIAL` de `js/app.js` y se editan en Ajustes.

## Modelo de datos

```
Proforma { id, numero (null = "Sin terminar"), fecha (AAAA-MM-DD), material, color,
           trabajos[] (claves de TRABAJOS o textos propios), tipo, titulo,
           textoManual (no regenerar título/descripción), cliente, atencion, descripcion,
           incluyeLista[] + incluye (texto), modo: 'suma' | 'opciones', grupos[], tiempoEntrega,
           anticipo (%), dictado (texto original), advertencias[], paso, creada, actualizada }
Grupo    { nombre (material, p. ej. "Cuarzo negro"), lineas[] }
Linea    { area, cantidad, unidad: 'ml' | 'm2' | 'fijo', precio (null = precio fijo), subtotal }
```

- `modo = 'opciones'`: los grupos son alternativas (el cliente elige una), cada uno con su total.
- `modo = 'suma'`: proyecto mixto o híbrido, un solo total.
- Tipos: Piedra sinterizada, Cuarzo, Granito, Mármol, Porcelanato, Grano lavado, Piedra sinterizada o cuarzo, Mixto, Otro (`ProformaParser.TIPOS`).
- El número se asigna al terminar los pasos (`guardarActual(true)`, usa `config.siguiente`); los borradores no gastan números.
- Título y descripción salen de material + color + trabajos (`actualizarTextos`). `textoManual` protege la descripción (escrita a mano o tomada de una guardada) y `tituloManual` el título; en proformas viejas sin `tituloManual`, `textoManual` protege los dos. Varios trabajos → título "trabajos de <material>".
- Descripciones guardadas: `config.descripciones` (máx. 20, la más reciente primero) y su último uso en `config.descripcionesUso` ({ texto: fecha ISO }); `limpiarDescripciones()` borra al abrir la app las que no se usan hace más de 90 días (`DIAS_DESCRIPCION`). En v7 se borraron una sola vez las 4 más recientes (`config.limpiezaDescripciones4`). Se guarda la descripción al pasar del paso 3; si se tomó una guardada y se eligió "Corregir la guardada", la reemplaza. Al usar una guardada o cambiar el material, `cambiarMaterialEnTexto` cambia el nombre del material anterior por el actual.
- Materiales que el usuario agrega: `config.materialesPropios` (máx. 12).
- La fecha es la del día en que se genera/envía (`fechaDeHoy` al abrir la pantalla final), salvo que se cambie a mano en Más opciones (`fechaManual`).
- En las medidas, el botón "✏️ Otro" permite escribir el detalle; lo escrito se recuerda en `config.areasPropias`.
- Lo que el usuario escribe en "incluye" se recuerda en `config.incluyePropios` (máx. 8). `config.trabajosPropios` (de versiones anteriores) sigue apareciendo como botones de trabajo; ya no hay campo para agregar trabajos: lo que no está en la lista se escribe en la descripción.
- Proformas guardadas con el formato viejo (`trabajo` único, `incluye` como texto) se leen con `trabajosDe()` / `incluyeDe()`.

## Reglas de cálculo

- `subtotal = cantidad × precio`, redondeado a 2 decimales. Si `precio` es null, el subtotal es un valor global escrito a mano.
- El total siempre se calcula; nunca se toma del dictado.
- Moneda: `$ 1,200.00` (USD, punto decimal, como en las proformas originales). Sin IVA.
- Si el dictado trae subtotales o totales que no cuadran, se generan `advertencias` y se usa el valor calculado. En los mensajes reales pasa a menudo (4.20 × 130 dictado como 545 en vez de 546; un total de 1050 que era 1053).

## Intérprete del dictado (`js/parser.js`)

Entrada típica (mensaje de WhatsApp o voz con pausas, cada pausa = nueva línea):

```
Proforma de piedra sinterizada y cuarzo
Atención Arq Juan Pérez
Descripción fabricación e instalación de mesones…
Cuarzo Negro:
Recepción
3ml x 150=450
Total=450
Piedra sinterizada:
Recepción
3ml x130=390
```

- `normalizar()`: corrige errores de voz ("pierda" → piedra, "sintetizada" → sinterizada, "instituciones de" → instalación de), convierte "punto"/"coma" en decimales, "metros" → `ml`, "metros cuadrados" → `m2`, "por"/"x"/"×" → `x`, "igual" → `=`, "nueva línea" → salto.
- Medida: `cantidad [ml|m2] x precio [= subtotal]`, `cantidad unidad = valor global`, o **precio fijo** sin metros: renglón "Instalación pared:" seguido de "300 dólares", "Arreglo mesón: 100" o dictado "… valor 100" (`prepararValoresFijos` los reescribe como "= valor").
- "Cliente Ing. X" sin "atención" se toma como Atención (es una persona).
- Renglones de la descripción que empiezan con mayúscula se unen con ". ".
- Palabras clave de cabecera: `proforma de`, `cliente`, `atención`, `descripción`; además `tiempo de entrega` y `forma de pago` en cualquier parte.
- El texto antes de cada medida da el **área** (última línea o, si es una línea larga, las palabras finales que están en `AREAS`/`QUALIFIERS`).
- Un renglón corto con un material (o "opción …") abre un **grupo** nuevo. Varios grupos con su propio total → `modo = 'opciones'`.
- En JS `\b` no reconoce letras con tilde: usar `(?![a-záéíóúñ])` cuando la palabra puede terminar en tilde.
- Todo cambio al intérprete necesita una prueba en `tests/parser.test.js`. Las pruebas usan nombres de clientes inventados.

## Guardado

- Siempre en `localStorage` (`gv_proformas`, `gv_config`), con autoguardado. Respaldo manual: exportar/importar JSON.
- Google Drive opcional: Ajustes guarda la URL `/exec` del Apps Script y la clave. Las peticiones son `POST` con cuerpo JSON en `text/plain` (evita el preflight de CORS). Acciones: `probar`, `guardar` (JSON en `datos/` + el mismo PDF que se envía, en base64), `listar`, `eliminar`.
- El ID de la carpeta de Drive y la clave **no** van al repositorio: se pegan en el script dentro de la cuenta del usuario.

## Publicación y teléfonos

- Al publicar cambios, **subir el número de versión** `?v=N` en los `<link>`/`<script>` de `index.html`; si no, los teléfonos siguen usando los archivos viejos guardados en caché.
- Enviar/guardar el PDF no funciona en navegadores internos (el que abre WhatsApp, Facebook, Instagram: Android WebView); ahí sale "URL desconocida". La app los detecta (`navegadorLimitado` en `app.js`) y ofrece abrir en Chrome con un enlace `intent://`. Debe usarse en Chrome o desde el ícono de "Agregar a pantalla principal".
- El PDF se prepara al abrir la proforma (`prepararPDF`), para que `navigator.share` se llame enseguida tras el toque (si se demora, el teléfono niega el permiso).
- La numeración empieza en **1996** (`CONFIG_INICIAL.siguiente`; migración única con `config.numeracion1996`). Se puede cambiar en Ajustes.

## Privacidad

El repositorio es público. No subir: PDFs de proformas reales (`.gitignore` excluye `*.pdf`), respaldos JSON, nombres de clientes, ID de carpeta ni clave de Drive. Excepción decidida por el usuario: `img/firma.png` (la firma del contratista) se publica para que salga sin configurar nada; con el repositorio público cualquiera puede descargarla.

## Pendiente / ideas

- Confirmar ortografía de la dirección ("Calle anagaes").
- Catálogo de precios sugeridos por material (vistos: granito 101 $/ml, cuarzo/sinterizada 100–150 $/ml, aumento en counter 180 $/ml, revestimiento 135 $/m²).
- El PDF no se puede ver en el visor del panel de pruebas; para revisarlo, dibujar sus instrucciones en un canvas o leerlo con `pypdf`.
