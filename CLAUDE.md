# CLAUDE.md — Generador de Proformas GV Mármol

## Qué es

Aplicación web estática (sin servidor ni base de datos) para crear las proformas de **GV Mármol** dictando por voz. El usuario dicta (o pega un mensaje de WhatsApp), la app interpreta el texto, arma la proforma, recalcula todo y genera el PDF tamaño Carta con el formato que antes se hacía en Word.

Idioma de la interfaz, del código de dominio y de los documentos: **español (Ecuador)**. Los usuarios usan principalmente el **celular**: todo cambio de interfaz debe probarse a 375 px de ancho.

Repositorio: https://github.com/avegac1996/proformasgvmarmol (público; se publica con GitHub Pages desde `main`).

## Estructura

| Archivo | Qué hace |
|---|---|
| `index.html` | Página única. Carga `js/parser.js` y `js/app.js` sin bundler. |
| `css/estilos.css` | Diseño celular primero (≥600 px tablet, ≥1100 px dos columnas) y `@media print` tamaño Carta. Clases `.h-*` = hoja de la proforma. |
| `js/parser.js` | `ProformaParser.interpretar(texto)` → proforma. UMD: funciona en navegador y en Node. Sin dependencias. |
| `js/app.js` | Pantallas (lista, editor, ajustes), dictado (Web Speech API, `es-EC`), guardado en `localStorage`, PDF con `window.print()`, conexión con Google Drive. |
| `drive/Codigo.gs` | Google Apps Script que el usuario instala en su cuenta: guarda JSON y PDF de cada proforma en una carpeta de Drive. |
| `tests/parser.test.js` | Pruebas del intérprete con `node:test` (`npm test`). |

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
Proforma { id, numero, fecha (AAAA-MM-DD), tipo, titulo, tituloAuto, cliente, atencion,
           descripcion, incluye, modo: 'suma' | 'opciones', grupos[], tiempoEntrega,
           anticipo (%), dictado (texto original), advertencias[], creada, actualizada }
Grupo    { nombre (material, p. ej. "Cuarzo negro"), lineas[] }
Linea    { area, cantidad, unidad: 'ml' | 'm2' | 'u', precio (null = valor global), subtotal }
```

- `modo = 'opciones'`: los grupos son alternativas (el cliente elige una), cada uno con su total.
- `modo = 'suma'`: proyecto mixto o híbrido, un solo total.
- Tipos: Piedra sinterizada, Cuarzo, Granito, Mármol, Porcelanato, Grano lavado, Piedra sinterizada o cuarzo, Mixto, Otro (`ProformaParser.TIPOS`).
- El número se asigna al guardar por primera vez (`config.siguiente`).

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
- Medida: `cantidad [ml|m2] x precio [= subtotal]` o `cantidad unidad = valor global`.
- Palabras clave de cabecera: `proforma de`, `cliente`, `atención`, `descripción`; además `tiempo de entrega` y `forma de pago` en cualquier parte.
- El texto antes de cada medida da el **área** (última línea o, si es una línea larga, las palabras finales que están en `AREAS`/`QUALIFIERS`).
- Un renglón corto con un material (o "opción …") abre un **grupo** nuevo. Varios grupos con su propio total → `modo = 'opciones'`.
- En JS `\b` no reconoce letras con tilde: usar `(?![a-záéíóúñ])` cuando la palabra puede terminar en tilde.
- Todo cambio al intérprete necesita una prueba en `tests/parser.test.js`. Las pruebas usan nombres de clientes inventados.

## Guardado

- Siempre en `localStorage` (`gv_proformas`, `gv_config`), con autoguardado. Respaldo manual: exportar/importar JSON.
- Google Drive opcional: Ajustes guarda la URL `/exec` del Apps Script y la clave. Las peticiones son `POST` con cuerpo JSON en `text/plain` (evita el preflight de CORS). Acciones: `probar`, `guardar` (JSON en `datos/` + PDF convertido por Google desde HTML), `listar`, `eliminar`.
- Por eso la hoja (`htmlHoja`) usa **tablas para la maquetación**, no flexbox: el conversor HTML→PDF de Google no soporta flexbox.
- El ID de la carpeta de Drive y la clave **no** van al repositorio: se pegan en el script dentro de la cuenta del usuario.

## Privacidad

El repositorio es público. No subir: PDFs de proformas reales (`.gitignore` excluye `*.pdf`), respaldos JSON, firma, nombres de clientes, ID de carpeta ni clave de Drive.

## Pendiente / ideas

- Confirmar ortografía de la dirección ("Calle anagaes").
- Catálogo de precios sugeridos por material (vistos: granito 101 $/ml, cuarzo/sinterizada 100–150 $/ml, aumento en counter 180 $/ml, revestimiento 135 $/m²).
- Generar el PDF directamente (sin el diálogo de impresión) si los usuarios lo encuentran confuso en el celular.
