# Proformas GV Mármol

Aplicación para hacer las proformas de GV Mármol desde el celular, **paso a paso y con la voz**, y enviarlas por WhatsApp en PDF con un solo toque. Está pensada para que la use fácilmente una persona mayor: letra grande, botones grandes y una sola pregunta por pantalla.

No necesita servidor ni base de datos: es una página estática (HTML, CSS y JavaScript) publicada en GitHub Pages.

## Cómo se hace una proforma

1. **+ Hacer una proforma nueva**
2. **¿Para quién es?** Escribir o tocar 🎤 y decir el nombre ("arquitecto Juan Pérez"). Aparecen los clientes anteriores para tocarlos.
3. **¿Proforma de qué?** Tocar el material: piedra sinterizada, cuarzo, granito, mármol, porcelanato, "piedra sinterizada o cuarzo". Si no está, escribirlo o dictarlo en **¿No está en la lista?** → **Agregar a la lista**: queda como botón para la próxima vez. Abajo aparece **Color** (opcional): tocar uno, escribirlo o dictarlo; si no se quiere poner, solo **Siguiente**.
4. **Descripción del trabajo.** Arriba se ve el material elegido y el cuadro **En la proforma dirá**, que se puede corregir o escribir completo (el teléfono subraya las palabras mal escritas). Debajo están las **Descripciones guardadas**: cada descripción que se usa queda guardada; al tocar una se pone en el cuadro (con el material de esta proforma) y se le cambia lo que haga falta. Si se cambia, se elige **Como otra nueva** o **Corregir la guardada** (reemplaza la que estaba mal escrita). 🗑 borra una guardada. Las que no se usan en 3 meses se borran solas. Al final, **Trabajos que lleva** (mesones de cocina, de baño, counter, barrederas, pisos, arreglos…): tocarlos arma el texto solo.
5. **¿Qué incluye el precio?** Marcar o quitar: materiales, transporte, mano de obra, instalación, salpicaderos, perforaciones, filo redondo, pulido, retiro de escombros, o agregar otro.
6. **Medidas y precios.** **+ Agregar medida** → tocar 🎤 **Decir la medida** (*"cocina 3 punto 20 metros por 120"*, *"arreglo de mesón valor 100"*) o tocar el lugar y escribir. En **¿Cómo se cobra?** se elige *por metro lineal*, *por metro cuadrado* o **precio fijo** (arreglos, instalaciones). El precio de la última proforma del mismo material aparece ya puesto.
7. **¿En cuánto tiempo se entrega?** Tocar 5, 7, 10… días o escribir otro tiempo. **✔ Terminar**.
8. **📤 Enviar por WhatsApp.** Se abre el menú de compartir del teléfono con el PDF listo. También hay **Guardar PDF en el teléfono**.

Con **+ Agregar otro material** se puede dar una segunda opción (por ejemplo cuarzo y granito) con las mismas medidas, para que el cliente compare, o combinar materiales en un solo total.

Las cuentas siempre las hace la app. En **Dictar todo de una vez** se puede dictar o pegar un mensaje de WhatsApp completo; si trae cuentas mal hechas, la app avisa y usa el valor correcto.

## Diseño de la proforma

Franja azul arriba, logo y "PROFORMA N.º 0001" con la fecha, datos de la empresa, recuadro con el cliente y el tiempo de entrega, descripción, tabla con encabezado azul, total destacado, condiciones (forma de pago, qué incluye, nota), **firma de Gustavo Vega** y pie con los datos de contacto. La vista previa de la app es el mismo PDF dibujado en pantalla.

La firma (`img/firma.png`) se tomó de las proformas originales. En **Ajustes** se puede reemplazar por una foto mejor, quitar o volver a la original.

## Colores

Son los de la proforma original en Word: azul del logo `#375f92`, azul del e-mail `#4f81bc`, grises de la tabla `#a0a0a0` y `#e3e3e3`, texto negro.

## Antes de entregarle el teléfono (configuración una sola vez)

1. Abrir `https://avegac1996.github.io/proformasgvmarmol/` en **Google Chrome** del teléfono.
2. Menú ⋮ → **Agregar a pantalla principal**. Queda un ícono como una app.
3. Tocar 🎤 una vez y **permitir el micrófono**.
4. **⚙️ Ajustes**: revisar los datos de la empresa y, si se usa, conectar Google Drive. La firma ya viene puesta; si se tiene una foto más nítida (sobre papel blanco), se puede subir ahí. **Guardar ajustes**.
5. Hacer una proforma de prueba y enviarla por WhatsApp a uno mismo.

## Dónde se guardan las proformas

- **En el teléfono**, siempre y automáticamente (también las que quedan a medias: aparecen como "Sin terminar").
- **En Google Drive** (opcional): al enviar, guardar el PDF o tocar **Terminar**, se suben el PDF y los datos a la carpeta de Drive. Desde otro dispositivo, **⟳ Traer proformas de Google Drive** las descarga.
- **Respaldo** manual en Ajustes (archivo `.json`).

### Conectar Google Drive

1. Abrir <https://script.google.com> con la cuenta dueña de la carpeta → **Nuevo proyecto**.
2. Pegar el contenido de [`drive/Codigo.gs`](drive/Codigo.gs).
3. Completar `CARPETA_ID` (la parte del enlace de la carpeta después de `/folders/`, sin `?usp=sharing`) y `CLAVE` (una clave inventada).
4. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Quién tiene acceso: *Cualquier usuario*. Autorizar.
5. Copiar la URL que termina en `/exec`.
6. En la app: **⚙️ Ajustes → Google Drive** → pegar la URL y la clave → **Probar conexión** → **Guardar ajustes**.

La clave evita que otra persona que encuentre la URL pueda escribir en la carpeta. No la publique.

## Publicarla (GitHub Pages)

**Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save.** En uno o dos minutos queda en `https://avegac1996.github.io/proformasgvmarmol/`. El micrófono necesita HTTPS, por eso se usa Pages.

## Desarrollo

```
index.html        página
css/estilos.css   diseño (celular primero) con los colores de la proforma
js/parser.js      interpreta el dictado → proforma
js/pdf.js         arma el PDF tamaño Carta sin librerías
js/vista.js       dibuja ese mismo PDF en pantalla (vista previa)
img/firma.png     firma del contratista
js/app.js         pantallas en pasos, micrófono, guardado, envío, Google Drive
drive/Codigo.gs   script de Google para guardar en Drive
tests/            pruebas del intérprete y del PDF
```

Pruebas (Node 20 o superior): `npm test`

Para verla en la computadora: `python -m http.server 8765` y abrir <http://localhost:8765>.
