# Proformas GV Mármol

Aplicación web para crear las proformas de GV Mármol **dictando por voz** desde el celular o la computadora. Arma la proforma, calcula subtotales y totales, la guarda y genera el PDF en tamaño Carta.

No necesita servidor ni base de datos: es una página estática (HTML, CSS y JavaScript).

## Cómo se usa

1. **+ Nueva** → toque **🎤 Dictar** y hable, por ejemplo:

   > Proforma de piedra sinterizada o cuarzo, atención señora Ana López, descripción fabricación e instalación de mesones de cuarzo blanco en cocina y baños.
   > *(pausa)* Cocina y cascada 10 metros por 120
   > *(pausa)* Baños 2 metros por 120
   > *(pausa)* Backsplash 7 punto 80 metros por 100

2. **✨ Crear proforma con el dictado**. También funciona si pega un mensaje de WhatsApp escrito con el mismo orden.
3. Revise los datos. Si en el dictado había cuentas mal hechas, la app avisa y usa el valor correcto.
4. **📄 Descargar PDF** → en la ventana de impresión elija *Guardar como PDF*.

Consejos para dictar:

| Para… | Diga… |
|---|---|
| Medidas en metros lineales | "cocina 3 punto 20 metros por 120" |
| Revestimientos | "paredes 18 metros cuadrados por 135" |
| Valor global sin precio unitario | "cascada 1 punto 80 metros igual 300" |
| Dar alternativas de material | "opción cuarzo negro … opción piedra sinterizada …" |
| Separar si se mezclan las áreas | "nueva línea" |
| Condiciones | "tiempo de entrega 10 días", "forma de pago 60%" |

Con varios materiales se elige si son **alternativas** (cada una con su total y el cliente escoge) o se **suman** (proyecto mixto o híbrido).

El dictado funciona en **Google Chrome** (Android, Windows, Mac). En iPhone, o si el botón no aparece, use el micrófono del teclado dentro del cuadro de texto.

## Dónde se guardan las proformas

- **En el navegador** del dispositivo, siempre y automáticamente. En **Mis proformas** se pueden abrir, duplicar, eliminar y hacer respaldo (descargar o cargar un archivo `.json`).
- **En Google Drive** (opcional): cada vez que se toca *Guardar* o *Descargar PDF*, se suben el PDF y los datos a una carpeta de Drive. Desde otro dispositivo, **⟳ Traer proformas de Drive** las descarga.

### Conectar Google Drive (una sola vez)

1. Abrir <https://script.google.com> con la cuenta dueña de la carpeta → **Nuevo proyecto**.
2. Pegar el contenido de [`drive/Codigo.gs`](drive/Codigo.gs).
3. Completar `CARPETA_ID` (la parte del enlace de la carpeta después de `/folders/`, sin `?usp=sharing`) y `CLAVE` (una clave inventada).
4. **Implementar → Nueva implementación → Aplicación web**. Ejecutar como: *Yo*. Quién tiene acceso: *Cualquier usuario*. Autorizar.
5. Copiar la URL que termina en `/exec`.
6. En la app: **Ajustes → Google Drive** → pegar la URL y la clave → **Probar conexión** → **Guardar ajustes**.

La clave evita que otra persona que encuentre la URL pueda escribir en la carpeta. No la publique.

## Publicarla (GitHub Pages)

El dictado por voz necesita HTTPS, así que la forma más simple de usarla en el celular es GitHub Pages:

1. En GitHub: **Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)` → Save**.
2. En uno o dos minutos queda en `https://avegac1996.github.io/proformasgvmarmol/`.
3. En el celular, abrir esa dirección en Chrome → menú ⋮ → **Agregar a pantalla principal**.

## Desarrollo

```
index.html        estructura de la página
css/estilos.css   diseño (celular primero) e impresión Carta
js/parser.js      interpreta el dictado → proforma
js/app.js         pantallas, guardado, PDF, Google Drive
drive/Codigo.gs   script de Google para guardar en Drive
tests/            pruebas del intérprete
```

Pruebas (Node 20 o superior): `npm test`

Para verla en la computadora: `python -m http.server 8765` y abrir <http://localhost:8765>.
