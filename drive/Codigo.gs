/**
 * Puente entre la app de Proformas GV Mármol y una carpeta de Google Drive.
 *
 * Instalación (una sola vez, con la cuenta dueña de la carpeta):
 *  1. Entrar a https://script.google.com  →  Nuevo proyecto.
 *  2. Borrar lo que haya y pegar este archivo completo.
 *  3. Completar CARPETA_ID y CLAVE (abajo).
 *  4. Implementar → Nueva implementación → tipo "Aplicación web".
 *       Ejecutar como: Yo.   Quién tiene acceso: Cualquier usuario.
 *  5. Autorizar el acceso a Drive y copiar la URL que termina en /exec.
 *  6. En la app: Ajustes → Google Drive → pegar la URL y la misma CLAVE.
 *
 * La app envía cada proforma; aquí se guarda:
 *   <carpeta>/Proforma_0001_Cliente_2026-11-30.pdf
 *   <carpeta>/datos/proforma_<id>.json   (para volver a abrirla y editarla)
 */

// ID de la carpeta: la parte de la URL después de /folders/ (sin ?usp=sharing).
const CARPETA_ID = 'PEGAR_AQUI_EL_ID_DE_LA_CARPETA';
// Clave que también se escribe en la app. Invente una difícil de adivinar.
const CLAVE = 'PEGAR_AQUI_UNA_CLAVE';

function doGet() {
  return salida({ ok: true, app: 'proformas-gv-marmol' });
}

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents);
    if (!CLAVE || CLAVE.indexOf('PEGAR_AQUI') === 0 || d.clave !== CLAVE) {
      return salida({ ok: false, error: 'Clave incorrecta' });
    }
    const carpeta = DriveApp.getFolderById(CARPETA_ID);
    const datos = subcarpeta(carpeta, 'datos');

    if (d.accion === 'probar') return salida({ ok: true, carpeta: carpeta.getName() });

    if (d.accion === 'guardar') {
      const p = d.proforma;
      if (!p || !p.id) return salida({ ok: false, error: 'Proforma vacía' });
      guardarTexto(datos, 'proforma_' + p.id + '.json', JSON.stringify(p));
      if (d.pdf && d.nombre) {
        // La app envía el PDF ya armado (en base64): queda igual al que se manda por WhatsApp.
        borrarPorPrefijo(carpeta, d.prefijo);
        const pdf = Utilities.newBlob(Utilities.base64Decode(d.pdf), 'application/pdf', d.nombre + '.pdf');
        carpeta.createFile(pdf);
      }
      return salida({ ok: true });
    }

    if (d.accion === 'listar') {
      const lista = [];
      const it = datos.getFiles();
      while (it.hasNext()) {
        const f = it.next();
        if (!/^proforma_.*\.json$/.test(f.getName())) continue;
        try {
          lista.push(JSON.parse(f.getBlob().getDataAsString('UTF-8')));
        } catch (err) {}
      }
      return salida({ ok: true, proformas: lista });
    }

    if (d.accion === 'eliminar') {
      borrarPorNombre(datos, 'proforma_' + d.id + '.json');
      borrarPorPrefijo(carpeta, d.prefijo);
      return salida({ ok: true });
    }

    return salida({ ok: false, error: 'Acción desconocida' });
  } catch (err) {
    return salida({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function salida(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function subcarpeta(padre, nombre) {
  const it = padre.getFoldersByName(nombre);
  return it.hasNext() ? it.next() : padre.createFolder(nombre);
}

function guardarTexto(carpeta, nombre, contenido) {
  const it = carpeta.getFilesByName(nombre);
  if (it.hasNext()) it.next().setContent(contenido);
  else carpeta.createFile(nombre, contenido, 'application/json');
}

function borrarPorNombre(carpeta, nombre) {
  const it = carpeta.getFilesByName(nombre);
  while (it.hasNext()) it.next().setTrashed(true);
}

// Envía a la papelera los PDF anteriores de la misma proforma (mismo número).
function borrarPorPrefijo(carpeta, prefijo) {
  if (!prefijo) return;
  const it = carpeta.getFiles();
  while (it.hasNext()) {
    const f = it.next();
    if (f.getName().indexOf(prefijo) === 0 && /\.pdf$/i.test(f.getName())) f.setTrashed(true);
  }
}
