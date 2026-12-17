/* Proformas GV Mármol — aplicación en pasos guiados, pensada para usarse fácil en el celular.
   Sin servidor: los datos quedan en el navegador y, si se configura, en Google Drive. */
(function () {
  'use strict';

  const P = window.ProformaParser;
  const CLAVE_PROFORMAS = 'gv_proformas';
  const CLAVE_CONFIG = 'gv_config';

  const CONFIG_INICIAL = {
    empresa: 'GV MÁRMOL',
    servicios: 'Mármol, Granito, Cuarzo, Piedra sinterizada, Porcelanato, Grano lavado',
    especialidades: 'Mesones, pisos, gradas, barrederas, revestimientos, lavamanos, fachadas, pulido y cristalizado',
    direccion: 'Calle anagaes N 52-521',
    telefonos: '2416481 / 0988007005',
    email: 'gvmarmol@hotmail.com',
    ruc: '1712721255001',
    contratista: 'Gustavo Vega',
    nota: 'En caso de que se produzca cualquier cambio o modificación especificada en esta proforma, resultará en un aumento en el costo o el valor asociado con nuestro producto/servicio.',
    entrega: '7 días',
    anticipo: 70,
    incluye: 'materiales, transporte y mano de obra',
    siguiente: 1996, // la numeración de GV Mármol continúa desde la 1996
    firma: '',
    logo: '',
    driveUrl: '',
    driveClave: '',
  };

  const MATERIALES = ['Piedra sinterizada', 'Cuarzo', 'Granito', 'Mármol', 'Porcelanato', 'Piedra sinterizada o cuarzo'];
  // Trabajos para tocar. Se pueden elegir varios; los "servicio" no son fabricación.
  // Los que el usuario escribe con "Otro trabajo" se guardan en config.trabajosPropios.
  const TRABAJOS = {
    cocina: { etiqueta: 'Mesones de cocina', frase: 'mesones de cocina', titulo: 'mesones', unidad: 'ml', areas: ['Cocina', 'Isla', 'Cascada', 'Backsplash'] },
    bano: { etiqueta: 'Mesones de baño', frase: 'mesones de baño', titulo: 'mesones', unidad: 'ml', areas: ['Baño'] },
    counter: { etiqueta: 'Counter o cascada', frase: 'counter', titulo: 'counter', unidad: 'ml', areas: ['Counter', 'Cascada'] },
    barrederas: { etiqueta: 'Barrederas', frase: 'barrederas', titulo: 'barrederas', unidad: 'ml', areas: ['Barrederas'] },
    paredes: { etiqueta: 'Paredes (revestimiento)', frase: 'revestimiento de paredes', titulo: 'revestimiento', unidad: 'm2', areas: ['Pared'] },
    pisos: { etiqueta: 'Pisos', frase: 'pisos', titulo: 'pisos', unidad: 'm2', areas: ['Piso'] },
    gradas: { etiqueta: 'Gradas', frase: 'gradas', titulo: 'gradas', unidad: 'ml', areas: ['Gradas'] },
    isla: { etiqueta: 'Isla de cocina', frase: 'isla de cocina', titulo: 'isla', unidad: 'ml', areas: ['Isla'] },
    lavamanos: { etiqueta: 'Lavamanos / lavabos', frase: 'lavamanos', titulo: 'lavamanos', unidad: 'fijo', areas: ['Lavamanos'] },
    duchas: { etiqueta: 'Duchas y tinas', frase: 'revestimiento de duchas', titulo: 'duchas', unidad: 'm2', areas: ['Ducha', 'Tina'] },
    fachadas: { etiqueta: 'Fachadas', frase: 'revestimiento de fachada', titulo: 'fachada', unidad: 'm2', areas: ['Fachada'] },
    chimenea: { etiqueta: 'Chimenea', frase: 'chimenea', titulo: 'chimenea', unidad: 'm2', areas: ['Chimenea'] },
    mesas: { etiqueta: 'Mesas y repisas', frase: 'mesas y repisas', titulo: 'mesas', unidad: 'ml', areas: ['Mesa', 'Repisa'] },
    ventanas: { etiqueta: 'Ventanas (alféizares)', frase: 'alféizares de ventanas', titulo: 'ventanas', unidad: 'ml', areas: ['Ventana'] },
    bbq: { etiqueta: 'BBQ / parrilla', frase: 'mesón de BBQ', titulo: 'BBQ', unidad: 'ml', areas: ['BBQ'] },
    pulido: { etiqueta: 'Pulido y cristalizado', frase: 'pulido y cristalizado de pisos', titulo: 'pulido', unidad: 'm2', servicio: true, areas: ['Pulido de piso'] },
    arreglo: { etiqueta: 'Arreglos o reparaciones', frase: 'arreglo de mesones', titulo: 'arreglos', unidad: 'fijo', servicio: true, areas: ['Arreglo de mesón'] },
  };
  const AREAS_RAPIDAS = ['Cocina', 'Baño', 'Isla', 'Cascada', 'Backsplash', 'Counter', 'Pared', 'Piso'];
  const UNIDAD_CORTA = { ml: 'm', m2: 'm²', u: 'u', fijo: '' };
  const UNIDAD_HOJA = { ml: 'ml', m2: 'm²', u: 'u', fijo: '' };

  // Lo que incluye el precio, como lista (acepta proformas viejas que lo tenían como texto).
  function incluyeDe(p) {
    if (Array.isArray(p.incluyeLista)) return p.incluyeLista;
    return String(p.incluye || '')
      .split(/\s*,\s*|\s+y\s+/)
      .map((s) => s.trim())
      .filter(Boolean);
  }
  function ponerIncluye(p, lista) {
    p.incluyeLista = lista;
    p.incluye = listaConY(lista);
  }

  function listaConY(items) {
    return items.length <= 1 ? items.join('') : items.slice(0, -1).join(', ') + ' y ' + items[items.length - 1];
  }

  // Trabajos de la proforma (acepta proformas guardadas con el formato anterior de un solo trabajo).
  function trabajosDe(p) {
    if (Array.isArray(p.trabajos)) return p.trabajos;
    if (p.trabajo === 'cocinabano') return ['cocina', 'bano'];
    return p.trabajo && TRABAJOS[p.trabajo] ? [p.trabajo] : [];
  }

  // Lugares para tocar en "¿Dónde va?" según los trabajos elegidos, con la forma de cobro de cada uno.
  function lugaresRapidos(p) {
    const mapa = new Map();
    for (const k of trabajosDe(p)) {
      const t = TRABAJOS[k];
      if (t) t.areas.forEach((a) => mapa.has(a) || mapa.set(a, t.unidad));
      else mapa.has(k) || mapa.set(k, 'fijo');
    }
    (config.areasPropias || []).forEach((a) => mapa.has(a) || mapa.set(a, null));
    AREAS_RAPIDAS.forEach((a) => mapa.has(a) || mapa.set(a, null));
    return [...mapa.entries()].slice(0, 18);
  }
  // Orden de los pasos: cliente, material, descripción, qué incluye, medidas, entrega.
  const PASO_CLIENTE = 1;
  const PASO_MATERIAL = 2;
  const PASO_DESCRIPCION = 3;
  const PASO_INCLUYE = 4;
  const PASO_MEDIDAS = 5;
  const PASO_ENTREGA = 6;
  const PASOS = 6;
  const PREGUNTAS = {
    [PASO_CLIENTE]: '¿Para quién es la proforma?',
    [PASO_MATERIAL]: '¿Proforma de qué?',
    [PASO_DESCRIPCION]: 'Descripción del trabajo',
    [PASO_INCLUYE]: '¿Qué incluye el precio?',
    [PASO_MEDIDAS]: 'Medidas y precios',
    [PASO_ENTREGA]: '¿En cuánto tiempo se entrega?',
  };
  // Materiales para tocar: los fijos y los que el usuario agregó (config.materialesPropios).
  const materialesTodos = () => [...new Set([...MATERIALES, ...(config.materialesPropios || [])])];
  const MAX_DESCRIPCIONES = 20;
  // Una descripción guardada que no se usa en 3 meses se borra sola (config.descripcionesUso = { texto: fecha ISO }).
  const DIAS_DESCRIPCION = 90;
  const ENTREGAS = ['5 días', '7 días', '10 días', '15 días', '20 días', '30 días', 'A convenir'];
  // "15" -> "15 días"; "una semana" se deja como está
  const normalizarEntrega = (t) => {
    t = String(t || '').trim().replace(/\.$/, '');
    return /^\d+$/.test(t) ? `${t} días` : t;
  };
  const COLORES = ['Blanco', 'Negro', 'Gris', 'Beige', 'Negro brillante', 'Blanco Carrara', 'Negro San Gabriel', 'Café'];
  const INCLUYE_OPCIONES = ['materiales', 'transporte', 'mano de obra', 'instalación', 'salpicaderos', 'perforaciones', 'filo redondo', 'pulido', 'retiro de escombros'];

  // ------------------------------------------------------------------ almacenamiento

  function leer(clave, porDefecto) {
    try {
      const v = JSON.parse(localStorage.getItem(clave));
      return v ?? porDefecto;
    } catch {
      return porDefecto;
    }
  }
  function escribir(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
      return true;
    } catch {
      aviso('No se pudo guardar: la memoria del navegador está llena.');
      return false;
    }
  }

  let config = Object.assign({}, CONFIG_INICIAL, leer(CLAVE_CONFIG, {}));
  let proformas = leer(CLAVE_PROFORMAS, []);
  if (config.servicios === 'Granito, Grano Lavado, Mármol, Porcelanato') {
    config.servicios = CONFIG_INICIAL.servicios;
    escribir(CLAVE_CONFIG, config);
  }
  // Una sola vez: llevar la numeración a 1996 en teléfonos que ya tenían la app (después se respeta Ajustes).
  if (!config.numeracion1996) {
    config.siguiente = Math.max(config.siguiente || 1, 1996, Math.max(0, ...proformas.map((p) => p.numero || 0)) + 1);
    config.numeracion1996 = true;
    escribir(CLAVE_CONFIG, config);
  }
  // Una sola vez: borrar las 4 descripciones guardadas más recientes (pedido del usuario, diciembre 2026).
  if (!config.limpiezaDescripciones4) {
    config.descripciones = (config.descripciones || []).slice(4);
    config.limpiezaDescripciones4 = true;
    escribir(CLAVE_CONFIG, config);
  }
  limpiarDescripciones();

  // Pone fecha de uso a las descripciones que no tienen y borra las que no se usan hace más de 3 meses.
  function limpiarDescripciones() {
    const ahora = Date.now();
    const uso = Object.assign({}, config.descripcionesUso);
    const lista = (config.descripciones || []).filter((d) => {
      if (!uso[d]) uso[d] = new Date(ahora).toISOString();
      return ahora - Date.parse(uso[d]) <= DIAS_DESCRIPCION * 864e5;
    });
    config.descripcionesUso = Object.fromEntries(lista.map((d) => [d, uso[d]]));
    const cambio = lista.length !== (config.descripciones || []).length || Object.keys(uso).length !== lista.length;
    config.descripciones = lista;
    if (cambio) escribir(CLAVE_CONFIG, config);
  }

  const estado = { vista: 'inicio', actual: null, paso: 1, desdeRevisar: false, form: null, filtro: '' };

  // ------------------------------------------------------------------------ utilidades

  const $ = (sel) => document.querySelector(sel);
  const app = $('#app');

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function num(v) {
    if (v === null || v === undefined) return null;
    const t = String(v).trim().replace(/\s/g, '').replace(/\$/g, '').replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  const r2 = P.redondear;
  const dinero = (n) => '$ ' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dec = (n) => (n === null || n === undefined ? '' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
  const capitalizar = (s) => {
    s = String(s || '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function hoyISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fechaLarga(iso) {
    const [a, m, d] = (iso || hoyISO()).split('-').map(Number);
    return `${String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`;
  }
  const numeroTxt = (n) => (n ? String(n).padStart(4, '0') : '----');
  function slug(s) {
    return (
      String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Cliente'
    );
  }
  const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  let avisoTimer;
  function aviso(msg, ms = 3800) {
    const el = $('#aviso');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => (el.hidden = true), ms);
  }

  // ------------------------------------------------------------------------ cálculos

  function subtotalLinea(l) {
    if (l.precio !== null && l.precio !== undefined && l.cantidad !== null && l.cantidad !== undefined) return r2(l.cantidad * l.precio);
    return l.subtotal ?? 0;
  }
  const faltaPrecio = (l) => (l.precio === null || l.precio === undefined) && !l.subtotal;
  const totalGrupo = (g) => r2(g.lineas.reduce((a, l) => a + (subtotalLinea(l) || 0), 0));
  function totales(p) {
    const porGrupo = p.grupos.map(totalGrupo);
    return { porGrupo, general: r2(porGrupo.reduce((a, b) => a + b, 0)) };
  }
  const esOpciones = (p) => p.grupos.length > 1 && p.modo === 'opciones';
  const resumenTotal = (p) => (esOpciones(p) ? totales(p).porGrupo.map(dinero).join(' / ') : dinero(totales(p).general));

  // ------------------------------------------------------------------------ proformas

  function proformaNueva() {
    return {
      id: nuevoId(),
      numero: null,
      creada: new Date().toISOString(),
      actualizada: null,
      fecha: hoyISO(),
      material: '',
      trabajos: [],
      tipo: '',
      titulo: '',
      textoManual: false,
      tituloManual: false,
      cliente: '',
      atencion: '',
      descripcion: '',
      incluye: config.incluye,
      incluyeLista: null,
      color: '',
      modo: 'suma',
      grupos: [{ nombre: '', lineas: [] }],
      tiempoEntrega: config.entrega,
      anticipo: config.anticipo,
      dictado: '',
      advertencias: [],
      paso: 1,
    };
  }

  /* Arma título y descripción con el material y TODOS los trabajos elegidos:
     "Fabricación e instalación de mesones de cocina y baño y barrederas en granito. Arreglo de mesones. Colocación de plancha en pared" */
  function actualizarTextos(p) {
    // Proformas viejas no tienen tituloManual: ahí textoManual protegía título y descripción.
    const tituloFijo = p.tituloManual ?? p.textoManual;
    const titulo = p.titulo;
    const descripcion = p.descripcion;
    armarTextos(p);
    if (tituloFijo) p.titulo = titulo;
    if (p.textoManual) p.descripcion = descripcion;
  }
  function armarTextos(p) {
    const ks = trabajosDe(p);
    const mat = (p.material || '').toLowerCase();
    let fab = ks.filter((k) => TRABAJOS[k] && !TRABAJOS[k].servicio).map((k) => TRABAJOS[k].frase);
    if (fab.includes('mesones de cocina') && fab.includes('mesones de baño')) {
      fab = fab.filter((f) => f !== 'mesones de baño').map((f) => (f === 'mesones de cocina' ? 'mesones de cocina y baño' : f));
    }
    const frases = [];
    // "Negro San Gabriel" -> "negro San Gabriel" (solo la primera letra en minúscula)
    let color = String(p.color || '').trim().replace(/^color\s+/i, '');
    color = color.charAt(0).toLowerCase() + color.slice(1);
    const enMaterial = mat ? ` en ${mat}${color ? ' color ' + color : ''}` : '';
    if (fab.length) frases.push(`Fabricación e instalación de ${listaConY(fab)}${enMaterial}`);
    ks.filter((k) => !TRABAJOS[k] || TRABAJOS[k].servicio).forEach((k) => frases.push(capitalizar(TRABAJOS[k] ? TRABAJOS[k].frase : k)));
    p.descripcion = frases.join('. ');
    const titulos = [...new Set(ks.map((k) => (TRABAJOS[k] ? TRABAJOS[k].titulo : null)))];
    if (ks.length && titulos.length === 1 && titulos[0]) p.titulo = mat ? `${titulos[0]} de ${mat}` : titulos[0];
    else if (ks.length) p.titulo = mat ? `trabajos de ${mat}` : 'trabajos';
    else p.titulo = mat;
  }

  let guardarTimer;
  function guardarPronto() {
    clearTimeout(guardarTimer);
    guardarTimer = setTimeout(() => guardarActual(), 400);
  }
  function guardarActual(numerar = false) {
    const p = estado.actual;
    if (!p) return;
    clearTimeout(guardarTimer);
    if (numerar && !p.numero) {
      p.numero = config.siguiente || 1;
      config.siguiente = p.numero + 1;
      escribir(CLAVE_CONFIG, config);
    }
    p.actualizada = new Date().toISOString();
    p.grupos.forEach((g) => g.lineas.forEach((l) => (l.subtotal = subtotalLinea(l))));
    const i = proformas.findIndex((x) => x.id === p.id);
    if (i >= 0) proformas[i] = p;
    else proformas.unshift(p);
    escribir(CLAVE_PROFORMAS, proformas);
  }

  function precioSugerido(p, gi, unidad) {
    const propias = (p.grupos[gi] || { lineas: [] }).lineas.filter((l) => l.precio && l.unidad === unidad);
    if (propias.length) return propias[propias.length - 1].precio;
    const material = (p.grupos.length > 1 && p.grupos[gi].nombre) || p.material;
    if (!material) return null;
    const otras = proformas
      .filter((x) => x.id !== p.id && x.numero)
      .sort((a, b) => (b.actualizada || '').localeCompare(a.actualizada || ''));
    for (const x of otras) {
      for (const g of x.grupos) {
        const mat = (x.grupos.length > 1 && g.nombre) || x.material || x.tipo;
        if ((mat || '').toLowerCase() !== material.toLowerCase()) continue;
        const l = [...g.lineas].reverse().find((l) => l.precio && l.unidad === unidad);
        if (l) return l.precio;
      }
    }
    return null;
  }

  // ------------------------------------------------------------------------ imágenes y PDF

  function jpegDesde(dataURL) {
    return new Promise((ok) => {
      if (!dataURL) return ok(null);
      const img = new Image();
      img.onload = () => {
        const c = document.createElement('canvas');
        c.width = img.width;
        c.height = img.height;
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0);
        const jpg = c.toDataURL('image/jpeg', 0.92);
        ok({ data: atob(jpg.split(',')[1]), w: c.width, h: c.height, src: jpg });
      };
      img.onerror = () => ok(null);
      img.src = dataURL;
    });
  }
  // Firma de Gustavo Vega tomada de las proformas originales; en Ajustes se puede cambiar por otra.
  const FIRMA_INCLUIDA = 'img/firma.png';
  const firmaActual = () => config.firma || (config.sinFirma ? '' : FIRMA_INCLUIDA);
  let imagenesPDF = { firma: null, logo: null };
  let imagenesListas = Promise.resolve();
  function prepararImagenes() {
    imagenesListas = Promise.all([jpegDesde(firmaActual()), jpegDesde(config.logo)]).then(([firma, logo]) => (imagenesPDF = { firma, logo }));
  }

  const nombreArchivo = (p) => `Proforma_${numeroTxt(p.numero)}_${slug(p.cliente || p.atencion)}_${p.fecha}`;

  async function obtenerPDF(p) {
    await imagenesListas;
    return new Blob([window.ProformaPDF.generar(p, config, imagenesPDF)], { type: 'application/pdf' });
  }

  /* Navegadores "limitados": el que se abre desde WhatsApp, Facebook, Instagram, etc. (Android WebView).
     No pueden compartir ni descargar archivos: al intentarlo muestran "URL desconocida".
     En ese caso se ofrece abrir la app en Google Chrome. */
  const UA = navigator.userAgent || '';
  const esAndroid = /Android/i.test(UA);
  const navegadorLimitado = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|GSA\//i.test(UA);
  const URL_APP = location.href.split('#')[0].split('?')[0];
  const urlAbrirEnChrome = () => `intent://${location.host}${location.pathname}#Intent;scheme=https;package=com.android.chrome;end`;

  function mostrarAbrirEnChrome() {
    cerrarModal();
    const m = document.createElement('div');
    m.className = 'modal';
    m.id = 'modal';
    m.innerHTML = `
      <div class="modal-caja" role="dialog" aria-modal="true">
        <h2>Abra la app en Google Chrome</h2>
        <p>Este navegador (el que se abre desde WhatsApp u otra app) <b>no permite enviar ni guardar el PDF</b>.</p>
        ${esAndroid ? `<a class="btn-gigante" href="${urlAbrirEnChrome()}">Abrir en Google Chrome</a>` : ''}
        <button class="btn-grande ancho" data-accion="copiar-enlace">📋 Copiar el enlace</button>
        <p class="sub">Para que siempre funcione: en Chrome toque ⋮ → <b>Agregar a pantalla principal</b> y abra la app desde ese ícono.</p>
        <button class="btn-sec" data-accion="cerrar-modal">Cerrar</button>
      </div>`;
    app.appendChild(m);
  }
  function cerrarModal() {
    const m = document.getElementById('modal');
    if (m) m.remove();
  }

  function descargarBlob(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  /* El PDF se arma apenas se abre la proforma (y cada vez que cambia), así al tocar "Enviar"
     el menú de compartir se abre al instante. Si se arma después del toque, el teléfono
     puede negar el permiso de compartir. */
  let pdfPreparado = null;
  const claveDe = (p) => JSON.stringify(Object.assign({}, p, { actualizada: null })) + (config.firma || '').length + (config.sinFirma ? 1 : 0);
  async function prepararPDF(p) {
    const clave = claveDe(p);
    if (pdfPreparado && pdfPreparado.clave === clave) return pdfPreparado;
    const blob = await obtenerPDF(p);
    const nombre = nombreArchivo(p) + '.pdf';
    pdfPreparado = { clave, blob, nombre, archivo: new File([blob], nombre, { type: 'application/pdf' }) };
    return pdfPreparado;
  }

  function guardarEnTelefono(pdf) {
    if (navegadorLimitado) return mostrarAbrirEnChrome();
    descargarBlob(pdf.blob, pdf.nombre);
    aviso('El PDF se guardó en Descargas.');
  }

  async function enviarPDF() {
    const p = estado.actual;
    guardarActual(true);
    if (navegadorLimitado) return mostrarAbrirEnChrome();
    const listo = pdfPreparado && pdfPreparado.clave === claveDe(p) ? pdfPreparado : null;
    const pdf = listo || (await prepararPDF(p));
    if (navigator.canShare && navigator.canShare({ files: [pdf.archivo] })) {
      try {
        await navigator.share({ files: [pdf.archivo], title: pdf.nombre });
        subirADrive(p, pdf.blob);
      } catch (e) {
        if (e.name === 'AbortError') return; // cerró el menú sin elegir
        if (e.name === 'NotAllowedError' && !listo) {
          aviso('El PDF ya está listo. Toque “Enviar por WhatsApp” otra vez.');
          return;
        }
        guardarEnTelefono(pdf);
      }
    } else {
      guardarEnTelefono(pdf);
      if (!navegadorLimitado) aviso('Se guardó el PDF en Descargas. Ábralo y envíelo por WhatsApp.', 5000);
    }
  }

  async function descargarPDF() {
    const p = estado.actual;
    guardarActual(true);
    const pdf = await prepararPDF(p);
    guardarEnTelefono(pdf);
    subirADrive(p, pdf.blob);
  }

  // ------------------------------------------------------------------------ Google Drive

  async function llamarDrive(datos) {
    if (!config.driveUrl) throw new Error('Google Drive no está configurado');
    const r = await fetch(config.driveUrl, { method: 'POST', body: JSON.stringify(Object.assign({ clave: config.driveClave }, datos)) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'respuesta inválida');
    return j;
  }
  function aBase64(blob) {
    return new Promise((ok) => {
      const fr = new FileReader();
      fr.onload = () => ok(String(fr.result).split(',')[1]);
      fr.readAsDataURL(blob);
    });
  }
  async function subirADrive(p, blob) {
    if (!config.driveUrl || !p) return;
    try {
      blob = blob || (await obtenerPDF(p));
      await llamarDrive({ accion: 'guardar', proforma: p, pdf: await aBase64(blob), nombre: nombreArchivo(p), prefijo: `Proforma_${numeroTxt(p.numero)}_` });
      aviso('También quedó guardada en Google Drive ✓');
    } catch (e) {
      aviso(`No se pudo subir a Google Drive (${e.message}). Quedó guardada en este teléfono.`);
    }
  }
  async function traerDeDrive() {
    aviso('Trayendo proformas de Google Drive…');
    try {
      const j = await llamarDrive({ accion: 'listar' });
      let n = 0;
      for (const d of j.proformas || []) {
        const i = proformas.findIndex((x) => x.id === d.id);
        if (i < 0) {
          proformas.push(d);
          n++;
        } else if ((d.actualizada || '') > (proformas[i].actualizada || '')) {
          proformas[i] = d;
          n++;
        }
      }
      config.siguiente = Math.max(config.siguiente || 1, Math.max(0, ...proformas.map((p) => p.numero || 0)) + 1);
      escribir(CLAVE_CONFIG, config);
      escribir(CLAVE_PROFORMAS, proformas);
      render();
      aviso(n ? `${n} proforma(s) traídas de Drive.` : 'Todo está al día.');
    } catch (e) {
      aviso(`No se pudo leer Google Drive: ${e.message}`);
    }
  }

  // ------------------------------------------------------------------------ hoja (vista previa)

  // Vista previa = el mismo PDF dibujado en pantalla (js/vista.js).
  let pintando = 0;
  async function pintarHoja() {
    const h = $('#hoja');
    if (!h || !estado.actual) return;
    const turno = ++pintando;
    await imagenesListas;
    if (turno !== pintando || !h.isConnected) return;
    await window.ProformaVista.pintar(h, window.ProformaPDF.construir(estado.actual, config, imagenesPDF));
    prepararPDF(estado.actual);
  }
  let pintarTimer;
  const pintarPronto = () => {
    clearTimeout(pintarTimer);
    pintarTimer = setTimeout(pintarHoja, 250);
  };
  window.addEventListener('resize', pintarPronto);

  // ------------------------------------------------------------------------ pantallas

  function cabecera() {
    return `<header class="barra">
      <div class="marca"><span class="logo-mini">GV</span><span class="marca-texto">Proformas<small>GV Mármol</small></span></div>
      ${estado.vista !== 'inicio' ? '<button class="btn-inicio" data-accion="inicio">🏠 Inicio</button>' : ''}
    </header>`;
  }

  // La fecha de la proforma es la del día en que se genera / envía, salvo que se cambie a mano.
  function fechaDeHoy(p) {
    if (p && !p.fechaManual && p.fecha !== hoyISO()) {
      p.fecha = hoyISO();
      guardarActual();
    }
  }

  function render(mantenerScroll = false) {
    if (estado.vista === 'revisar') fechaDeHoy(estado.actual);
    pararMic();
    const scroll = window.scrollY;
    const v = estado.vista;
    const cuerpo = v === 'paso' ? vPaso() : v === 'revisar' ? vRevisar() : v === 'dictar' ? vDictar() : v === 'ajustes' ? vAjustes() : vInicio();
    app.innerHTML = cabecera() + `<main class="vista-${v}">${cuerpo}</main>`;
    if (v === 'revisar') pintarHoja();
    if (v === 'paso' && estado.paso === PASO_MEDIDAS) actualizarResultadoForm();
    window.scrollTo(0, mantenerScroll ? scroll : 0);
  }

  function avisoNavegador() {
    return navegadorLimitado
      ? `<div class="advertencias"><b>Está usando un navegador que no puede enviar PDF.</b><br>Ábrala en Google Chrome para poder enviar y guardar las proformas.
          <button class="btn-grande ancho" data-accion="abrir-chrome">Cómo abrirla en Chrome</button></div>`
      : '';
  }

  function vInicio() {
    const f = estado.filtro.toLowerCase();
    const lista = [...proformas]
      .sort((a, b) => (b.actualizada || b.creada || '').localeCompare(a.actualizada || a.creada || ''))
      .filter((p) => !f || [p.cliente, p.atencion, p.titulo, numeroTxt(p.numero)].join(' ').toLowerCase().includes(f));
    return `
      ${avisoNavegador()}
      <button class="btn-gigante" data-accion="nueva"><span class="icono mas-icono">+</span>Hacer una proforma nueva</button>
      ${proformas.length ? '<h2 class="titulo-seccion">Proformas hechas</h2>' : ''}
      ${proformas.length > 6 ? `<input type="search" id="buscar" class="buscar" placeholder="Buscar por nombre o número" value="${esc(estado.filtro)}">` : ''}
      <div class="lista">
        ${lista
          .map(
            (p) => `
          <button class="item" data-accion="abrir" data-id="${p.id}">
            <span class="item-arriba">${p.numero ? `<span class="item-num">N.º ${numeroTxt(p.numero)}</span>` : '<span class="item-borrador">Sin terminar</span>'}<span class="item-fecha">${esc(fechaLarga(p.fecha))}</span></span>
            <span class="item-nombre">${esc(p.atencion || p.cliente || 'Sin nombre')}</span>
            <span class="item-abajo"><span>${esc(capitalizar(p.material || p.tipo || p.titulo || ''))}</span><b>${resumenTotal(p)}</b></span>
          </button>`
          )
          .join('')}
      </div>
      <div class="enlaces">
        <button class="btn-sec" data-accion="dictar">🎤 Dictar todo de una vez</button>
        ${config.driveUrl ? '<button class="btn-sec" data-accion="traer-drive">⟳ Traer proformas de Google Drive</button>' : ''}
        <button class="btn-sec" data-accion="ajustes">⚙️ Ajustes</button>
      </div>`;
  }

  function micBoton(destino, etiqueta) {
    return `<button class="mic-mini" data-accion="mic-campo" data-destino="${destino}" aria-label="Dictar ${etiqueta}">🎤</button>`;
  }

  function vPaso() {
    const p = estado.actual;
    const n = estado.paso;
    let cuerpo = '';
    if (n === PASO_MATERIAL) {
      const lista = materialesTodos();
      if (p.material && !lista.includes(p.material)) lista.push(p.material);
      cuerpo = `
        <p class="sub">Toque el material.</p>
        <div class="tiles">
          ${lista.map((m) => `<button class="tile ${p.material === m ? 'sel' : ''}" data-accion="material" data-m="${esc(m)}">${p.material === m ? '✓ ' : ''}${esc(m)}</button>`).join('')}
        </div>
        <div class="campo otro-trabajo">
          <label for="f-material-nuevo">¿No está en la lista? Escríbalo aquí</label>
          <div class="con-mic"><input id="f-material-nuevo" autocomplete="off" spellcheck="true" lang="es" autocapitalize="sentences" placeholder="Ej.: Granito importado">${micBoton('f-material-nuevo', 'material')}</div>
          <button class="btn-grande ancho" data-accion="agregar-material"><span class="mas-icono">+</span> Agregar a la lista</button>
        </div>
        ${
          p.material
            ? `<div class="campo color-campo">
                <label for="f-color">Color <small>(opcional: si no quiere ponerlo, toque Siguiente)</small></label>
                <div class="chips">${COLORES.map((c) => `<button class="chip ${p.color === c ? 'sel' : ''}" data-accion="color" data-c="${c}">${c}</button>`).join('')}</div>
                <div class="con-mic"><input id="f-color" data-campo-p="color" value="${esc(p.color || '')}" autocomplete="off" spellcheck="true" lang="es" placeholder="Escriba otro color">${micBoton('f-color', 'color')}</div>
              </div>`
            : ''
        }`;
    } else if (n === PASO_CLIENTE) {
      const previos = [...new Map(proformas.filter((x) => x.id !== p.id && x.atencion).map((x) => [x.atencion, x])).values()].slice(0, 4);
      cuerpo = `
        <div class="campo">
          <label for="f-atencion">Nombre de la persona</label>
          <div class="con-mic"><input id="f-atencion" data-campo-p="atencion" value="${esc(p.atencion)}" autocomplete="off" placeholder="Ej.: Arq. Juan Pérez">${micBoton('f-atencion', 'nombre')}</div>
          <div class="chips">${['Arq.', 'Ing.', 'Sr.', 'Sra.'].map((t) => `<button class="chip" data-accion="tratamiento" data-t="${t}">${t}</button>`).join('')}</div>
        </div>
        ${
          previos.length
            ? `<p class="sub">O toque un cliente anterior:</p><div class="chips">${previos
                .map((x) => `<button class="chip chip-cliente" data-accion="cliente-previo" data-id="${x.id}">${esc(x.atencion)}</button>`)
                .join('')}</div>`
            : ''
        }
        <div class="campo">
          <label for="f-cliente">Empresa o conjunto <small>(solo si tiene)</small></label>
          <div class="con-mic"><input id="f-cliente" data-campo-p="cliente" value="${esc(p.cliente)}" autocomplete="off" placeholder="Ej.: Conjunto Los Álamos">${micBoton('f-cliente', 'empresa')}</div>
        </div>`;
    } else if (n === PASO_DESCRIPCION) {
      const elegidos = trabajosDe(p);
      const propios = [...(config.trabajosPropios || []), ...elegidos.filter((k) => !TRABAJOS[k])];
      const todos = [...Object.keys(TRABAJOS), ...new Set(propios)];
      const guardadas = config.descripciones || [];
      const material = [p.material, p.color ? 'color ' + p.color : ''].filter(Boolean).join(' ');
      cuerpo = `
        <div class="vista-texto material-elegido"><b>Material:</b> ${esc(material || 'sin elegir')} <button class="btn-link" data-accion="ir-material">Cambiar</button></div>
        <div class="campo">
          <label for="f-descripcion">En la proforma dirá: <small>(toque el texto para corregirlo o escribir otro)</small></label>
          <div class="con-mic"><textarea id="f-descripcion" data-campo-p="descripcion" rows="5" spellcheck="true" lang="es" autocapitalize="sentences" placeholder="Ej.: Fabricación e instalación de mesones de cocina en granito negro">${esc(p.descripcion)}</textarea>${micBoton('f-descripcion', 'descripción')}</div>
          ${p.textoManual && elegidos.length ? '<button class="btn-sec" data-accion="rearmar-descripcion">↺ Volver a armar el texto con los trabajos marcados</button>' : ''}
        </div>
        ${
          estado.descOrigen !== null && estado.descOrigen !== undefined && guardadas[estado.descOrigen] !== undefined
            ? `<div class="campo"><label class="et">Si la cambia, ¿cómo se guarda?</label>
                <div class="segmento">
                  <button class="${estado.descReemplazar ? '' : 'sel'}" data-accion="desc-modo" data-r="">Como otra nueva</button>
                  <button class="${estado.descReemplazar ? 'sel' : ''}" data-accion="desc-modo" data-r="1">Corregir la guardada</button>
                </div></div>`
            : ''
        }
        ${
          guardadas.length
            ? `<h2 class="titulo-seccion">Descripciones guardadas</h2>
               <p class="sub">Toque una para usarla. Después puede cambiarle lo que haga falta.</p>
               <div class="desc-lista">${guardadas
                 .map(
                   (d, i) => `<div class="desc-item ${p.descripcion === d ? 'sel' : ''}">
                     <button class="desc-usar" data-accion="usar-descripcion" data-i="${i}">${esc(d)}</button>
                     <button class="btn-icono" data-accion="borrar-descripcion" data-i="${i}" aria-label="Borrar esta descripción">🗑</button>
                   </div>`
                 )
                 .join('')}</div>`
            : '<p class="sub">Las descripciones que escriba se guardan aquí para usarlas otra vez.</p>'
        }
        ${
          guardadas.length ? '<p class="sub">Las que no se usen en 3 meses se borran solas.</p>' : ''
        }
        <h2 class="titulo-seccion">Trabajos que lleva</h2>
        <p class="sub">Toque los que lleva y el texto de arriba se arma solo. Puede elegir varios.</p>
        <div class="tiles">
          ${todos
            .map((k) => {
              const sel = elegidos.includes(k);
              return `<button class="tile ${sel ? 'sel' : ''}" data-accion="trabajo" data-t="${esc(k)}" aria-pressed="${sel}">${sel ? '✓ ' : ''}${esc(TRABAJOS[k] ? TRABAJOS[k].etiqueta : capitalizar(k))}</button>`;
            })
            .join('')}
        </div>`;
    } else if (n === PASO_INCLUYE) {
      const elegidos = incluyeDe(p);
      const todos = [...new Set([...INCLUYE_OPCIONES, ...(config.incluyePropios || []), ...elegidos])];
      cuerpo = `
        <p class="sub">Toque para marcar o quitar. Puede elegir varios, o ninguno.</p>
        <div class="tiles">
          ${todos
            .map((k) => {
              const sel = elegidos.includes(k);
              return `<button class="tile ${sel ? 'sel' : ''}" data-accion="incluye" data-i="${esc(k)}" aria-pressed="${sel}">${sel ? '✓ ' : ''}${esc(capitalizar(k))}</button>`;
            })
            .join('')}
        </div>
        <div class="campo otro-trabajo">
          <label for="f-otro-incluye">¿Incluye algo más?</label>
          <div class="con-mic"><input id="f-otro-incluye" autocomplete="off" spellcheck="true" lang="es" placeholder="Ej.: salpicaderos de 10 cm">${micBoton('f-otro-incluye', 'qué incluye')}</div>
          <button class="btn-grande ancho" data-accion="agregar-incluye"><span class="mas-icono">+</span> Agregar</button>
        </div>
        <div class="vista-texto">${elegidos.length ? `<b>En la proforma dirá:</b><br>Incluye: ${esc(listaConY(elegidos))}.` : 'No se pondrá qué incluye.'}</div>`;
    } else if (n === PASO_ENTREGA) {
      cuerpo = `
        <p class="sub">Toque una opción, o escriba o diga otro tiempo.</p>
        <div class="tiles">
          ${ENTREGAS.map((t) => `<button class="tile ${p.tiempoEntrega === t ? 'sel' : ''}" data-accion="entrega" data-t="${t}">${p.tiempoEntrega === t ? '✓ ' : ''}${t}</button>`).join('')}
        </div>
        <div class="campo otro-trabajo">
          <label for="f-entrega">Otro tiempo de entrega</label>
          <div class="con-mic"><input id="f-entrega" data-campo-p="tiempoEntrega" value="${esc(ENTREGAS.includes(p.tiempoEntrega) ? '' : p.tiempoEntrega || '')}" autocomplete="off" placeholder="Ej.: 12 días, de acuerdo a lo acordado">${micBoton('f-entrega', 'tiempo de entrega')}</div>
        </div>
        <div class="vista-texto"><b>En la proforma dirá (abajo):</b><br>Tiempo aproximado de entrega: ${esc(normalizarEntrega(p.tiempoEntrega) || config.entrega)}.</div>`;
    } else {
      cuerpo = vMedidas(p);
    }
    const etiquetaSig = estado.desdeRevisar ? '✔ Ver la proforma' : n === PASOS ? '✔ Terminar' : 'Siguiente ▶';
    return `
      <div class="progreso">${Array.from({ length: PASOS }, (_, i) => i + 1).map((i) => `<span class="${i < n ? 'hecho' : i === n ? 'actual' : ''}"></span>`).join('')}</div>
      <p class="paso-num">Paso ${n} de ${PASOS}</p>
      <h1 class="pregunta">${PREGUNTAS[n]}</h1>
      ${cuerpo}
      <div class="nav-pasos">
        <button class="btn-grande" data-accion="atras">◀ Atrás</button>
        <button class="btn-grande principal" data-accion="siguiente">${etiquetaSig}</button>
      </div>`;
  }

  function vMedidas(p) {
    const varios = p.grupos.length > 1;
    const t = totales(p);
    let h = '';
    if (varios) {
      h += `<div class="modo">
        <label class="${p.modo === 'opciones' ? 'sel' : ''}"><input type="radio" name="modo" value="opciones" ${p.modo === 'opciones' ? 'checked' : ''}><span><b>Para comparar:</b> el cliente elige uno (cada uno con su total)</span></label>
        <label class="${p.modo !== 'opciones' ? 'sel' : ''}"><input type="radio" name="modo" value="suma" ${p.modo !== 'opciones' ? 'checked' : ''}><span><b>Combinados:</b> se usan todos y se suman (un solo total)</span></label>
      </div>`;
    }
    p.grupos.forEach((g, gi) => {
      h += '<div class="grupo">';
      if (varios) {
        h += `<div class="grupo-cab">
          <span class="g-num">${p.modo === 'opciones' ? 'Opción' : 'Material'} ${gi + 1}</span>
          <input class="g-nombre" data-campo-grupo="nombre" data-g="${gi}" value="${esc(g.nombre)}" placeholder="¿Qué material?">
          <button class="btn-icono" data-accion="quitar-grupo" data-g="${gi}" aria-label="Quitar este material">🗑</button>
        </div>`;
      }
      g.lineas.forEach((l, li) => {
        if (estado.form && estado.form.g === gi && estado.form.l === li) {
          h += vForm();
          return;
        }
        const falta = faltaPrecio(l);
        const calc =
          l.precio !== null && l.precio !== undefined
            ? `${dec(l.cantidad)} ${UNIDAD_CORTA[l.unidad]} × ${dinero(l.precio)}`
            : `${l.cantidad !== null && l.cantidad !== undefined ? dec(l.cantidad) + ' ' + UNIDAD_CORTA[l.unidad] + ' · ' : ''}precio fijo`;
        h += `<div class="medida ${falta ? 'falta' : ''}">
          <div class="m-fila"><span class="m-area">${esc(l.area || 'Sin nombre')}</span><span class="m-sub">${falta ? 'Falta el precio' : dinero(subtotalLinea(l))}</span></div>
          <div class="m-calc">${calc}</div>
          ${estado.form ? '' : `<div class="m-acc"><button data-accion="editar-medida" data-g="${gi}" data-l="${li}">✏️ Cambiar</button><button data-accion="borrar-medida" data-g="${gi}" data-l="${li}">🗑 Quitar</button></div>`}
        </div>`;
      });
      if (estado.form && estado.form.g === gi && estado.form.l === null) h += vForm();
      else if (!estado.form) h += `<button class="btn-agregar" data-accion="nueva-medida" data-g="${gi}"><span class="mas-icono">+</span> Agregar medida</button>`;
      if (varios) h += `<p class="g-total">Total ${p.modo === 'opciones' ? 'de esta opción' : ''}: <b>${dinero(t.porGrupo[gi])}</b></p>`;
      h += '</div>';
    });
    if (!esOpciones(p)) h += `<div class="total-grande">TOTAL <b>${dinero(t.general)}</b></div>`;
    if (!estado.form) h += '<button class="btn-sec" data-accion="agregar-grupo"><span class="mas-icono">+</span> Agregar otro material (para comparar o combinar)</button>';
    return h;
  }

  function vForm() {
    const f = estado.form;
    return `
      <div class="form-medida" id="form-medida">
        <button class="btn-mic-grande" data-accion="mic-medida">🎤 Decir la medida</button>
        <p class="sub centro">Ejemplos: “cocina 3 punto 20 metros por 120” · “arreglo de mesón valor 100”</p>
        <label class="et" for="f-area">¿Qué es o dónde va?</label>
        <div class="chips">${lugaresRapidos(estado.actual)
          .map(([a, u]) => `<button class="chip ${f.area === a ? 'sel' : ''}" data-accion="area-rapida" data-a="${esc(a)}" data-u="${u || ''}">${esc(a)}</button>`)
          .concat(`<button class="chip chip-otro ${f.areaOtro ? 'sel' : ''}" data-accion="area-otro">✏️ Otro</button>`)
          .join('')}</div>
        <div class="con-mic ${f.areaOtro ? 'resaltado' : ''}"><input id="f-area" value="${esc(f.area)}" placeholder="Escriba o diga aquí qué es o dónde va" autocomplete="off">${micBoton('f-area', 'lugar')}</div>
        <label class="et">¿Cómo se cobra?</label>
        <div class="segmento tres">
          <button class="${f.unidad === 'ml' ? 'sel' : ''}" data-accion="unidad" data-u="ml">Por metro lineal</button>
          <button class="${f.unidad === 'm2' ? 'sel' : ''}" data-accion="unidad" data-u="m2">Por metro cuadrado</button>
          <button class="${f.unidad === 'fijo' ? 'sel' : ''}" data-accion="unidad" data-u="fijo">Precio fijo</button>
        </div>
        ${
          f.unidad === 'fijo'
            ? ''
            : `<label class="et" for="f-cant">¿Cuántos ${f.unidad === 'm2' ? 'metros cuadrados' : 'metros'}?</label>
               <input id="f-cant" class="num-grande" inputmode="decimal" value="${f.cantidad ?? ''}" placeholder="0.00" autocomplete="off">`
        }
        <label class="et" for="f-precio" id="et-precio">${etiquetaPrecio(f)}</label>
        <input id="f-precio" class="num-grande" inputmode="decimal" value="${(f.unidad === 'fijo' ? f.total : f.precio) ?? ''}" placeholder="$" autocomplete="off">
        <p class="f-resultado" id="f-resultado"></p>
        <div class="dos">
          <button class="btn-grande" data-accion="cancelar-medida">Cancelar</button>
          <button class="btn-grande principal" data-accion="guardar-medida">✔ Listo</button>
        </div>
      </div>`;
  }

  function vRevisar() {
    const p = estado.actual;
    return `
      <h1 class="pregunta">Proforma N.º ${numeroTxt(p.numero)}</h1>
      ${
        p.advertencias && p.advertencias.length
          ? `<div class="advertencias"><b>Revise estas cuentas (ya se corrigieron):</b><ul>${p.advertencias.map((a) => `<li>${esc(a)}</li>`).join('')}</ul><button class="btn-sec" data-accion="ocultar-adv">Entendido</button></div>`
          : ''
      }
      <div class="total-grande">${esOpciones(p) ? 'TOTALES' : 'TOTAL'} <b>${resumenTotal(p)}</b></div>
      <button class="btn-gigante" data-accion="enviar"><span class="icono">📤</span>Enviar por WhatsApp</button>
      <button class="btn-grande ancho" data-accion="descargar">📄 Guardar PDF en el teléfono</button>
      <p class="sub">Así se verá:</p>
      <div class="hoja-marco"><div id="hoja" class="hoja"></div></div>
      <h2 class="titulo-seccion">¿Quiere cambiar algo?</h2>
      <div class="cambios">
        <button class="btn-grande" data-accion="ir-paso" data-paso="${PASO_CLIENTE}">👤 Cliente</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="${PASO_MATERIAL}">🪨 Material</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="${PASO_DESCRIPCION}">🛠 Descripción</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="${PASO_INCLUYE}">✅ Qué incluye</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="${PASO_MEDIDAS}">📏 Medidas</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="${PASO_ENTREGA}">🕒 Entrega</button>
      </div>
      <details class="mas">
        <summary>Más opciones (fecha, entrega, texto)</summary>
        <div class="campo"><label>Fecha</label><input type="date" data-campo-p="fecha" value="${esc(p.fecha)}"></div>
        <div class="campo"><label>Tiempo de entrega</label><input data-campo-p="tiempoEntrega" value="${esc(p.tiempoEntrega)}"></div>
        <div class="campo"><label>Anticipo al inicio de obra (%)</label><input data-campo-p="anticipo" inputmode="numeric" value="${esc(p.anticipo)}"></div>
        <div class="campo"><label>Título: “Proforma de…”</label><input data-campo-p="titulo" value="${esc(p.titulo)}"></div>
        <div class="campo"><label>Descripción</label><textarea data-campo-p="descripcion" rows="3" spellcheck="true" lang="es">${esc(p.descripcion)}</textarea></div>
      </details>
      <button class="btn-grande ancho principal" data-accion="terminar">✔ Terminar</button>
      <div class="enlaces">
        <button class="btn-sec" data-accion="duplicar">📋 Hacer una copia para otro cliente</button>
        <button class="btn-sec peligro" data-accion="borrar">🗑 Borrar esta proforma</button>
      </div>`;
  }

  function vDictar() {
    const p = estado.actual;
    const voz = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    return `
      <h1 class="pregunta">Dictar todo de una vez</h1>
      <p class="sub">Toque el micrófono y diga todo seguido. También puede pegar aquí un mensaje de WhatsApp.</p>
      <button class="btn-mic-grande" id="btn-mic" data-accion="mic-continuo">🎤 Empezar a dictar</button>
      ${voz ? '' : '<p class="sub">Este navegador no permite dictar aquí. Use Google Chrome o el micrófono del teclado.</p>'}
      <textarea id="dictado" class="dictado" rows="8" placeholder="Proforma de granito, atención arquitecto Juan Pérez, descripción mesones de cocina…&#10;Cocina 3 punto 20 metros por 120&#10;Baño 1 punto 50 metros por 100">${esc(p.dictado)}</textarea>
      <p id="interino" class="sub"></p>
      <button class="btn-gigante" data-accion="interpretar"><span class="icono">✨</span>Crear la proforma</button>
      <details class="mas"><summary>Ver ejemplo y consejos</summary>
        <ul class="consejos">
          <li>Diga <b>“proforma de …”</b>, <b>“atención …”</b> y <b>“descripción …”</b>.</li>
          <li>Cada lugar con su medida: <b>“cocina 3 punto 20 metros por 120”</b>. Haga una pausa entre uno y otro.</li>
          <li>Paredes o pisos: <b>“metros cuadrados”</b>.</li>
          <li>Para comparar materiales: <b>“opción cuarzo negro …”</b> y luego <b>“opción granito …”</b>.</li>
          <li>No hace falta decir los totales.</li>
        </ul>
      </details>`;
  }

  function vAjustes() {
    const c = config;
    const campo = (k, et, extra = '') => `<div class="campo"><label>${et}</label><input data-config="${k}" value="${esc(c[k])}" ${extra}></div>`;
    return `
      <h1 class="pregunta">Ajustes</h1>
      <div class="tarjeta"><h2>Datos de la empresa</h2>
        ${campo('empresa', 'Nombre (logo)')}${campo('servicios', 'Materiales que trabaja (separados por coma)')}${campo('especialidades', 'Trabajos que hace (aparecen bajo los materiales)')}${campo('direccion', 'Dirección')}
        ${campo('telefonos', 'Teléfonos')}${campo('email', 'E-mail')}${campo('ruc', 'RUC')}${campo('contratista', 'Contratista que firma')}
      </div>
      <div class="tarjeta"><h2>Valores por defecto</h2>
        ${campo('entrega', 'Tiempo de entrega')}${campo('anticipo', 'Anticipo (%)', 'inputmode="numeric"')}${campo('incluye', 'Incluye')}
        ${campo('siguiente', 'Número de la próxima proforma', 'inputmode="numeric"')}
        <div class="campo"><label>Nota</label><textarea data-config="nota" rows="4">${esc(c.nota)}</textarea></div>
      </div>
      <div class="tarjeta"><h2>Firma y logo</h2>
        <p class="sub">Foto de la firma sobre papel blanco. Se guarda solo en este teléfono.</p>
        <div class="imagenes">
          <div><b>Firma</b>${firmaActual() ? `<img src="${esc(firmaActual())}" alt="Firma">` : '<span class="sub">Sin firma</span>'}
            <label class="btn-grande">Subir firma<input type="file" accept="image/*" data-imagen="firma" hidden></label>
            ${firmaActual() ? '<button class="btn-sec peligro" data-accion="quitar-imagen" data-k="firma">Quitar</button>' : '<button class="btn-sec" data-accion="firma-original">Usar la firma original</button>'}</div>
          <div><b>Logo</b>${c.logo ? `<img src="${esc(c.logo)}" alt="Logo">` : '<span class="sub">Óvalo azul con el nombre</span>'}
            <label class="btn-grande">Subir logo<input type="file" accept="image/*" data-imagen="logo" hidden></label>
            ${c.logo ? '<button class="btn-sec peligro" data-accion="quitar-imagen" data-k="logo">Quitar</button>' : ''}</div>
        </div>
      </div>
      <div class="tarjeta"><h2>Google Drive</h2>
        <p class="sub">Para guardar cada proforma (PDF y datos) en la carpeta de Drive. Ver instrucciones en el README del proyecto.</p>
        <div class="campo"><label>URL del script (termina en /exec)</label><input data-config="driveUrl" value="${esc(c.driveUrl)}" inputmode="url" placeholder="https://script.google.com/macros/s/…/exec"></div>
        <div class="campo"><label>Clave</label><input data-config="driveClave" type="password" value="${esc(c.driveClave)}" autocomplete="off"></div>
        ${c.driveUrl ? '<button class="btn-sec" data-accion="probar-drive">Probar conexión</button>' : ''}
      </div>
      <div class="tarjeta"><h2>Respaldo</h2>
        <p class="sub">Copia de todas las proformas en un archivo, para pasarlas a otro teléfono.</p>
        <button class="btn-sec" data-accion="exportar">⬇ Descargar respaldo</button>
        <label class="btn-sec">⬆ Cargar respaldo<input type="file" id="importar" accept="application/json,.json" hidden></label>
      </div>
      <button class="btn-gigante" data-accion="guardar-config">Guardar ajustes</button>`;
  }

  // ------------------------------------------------------------------------ micrófono

  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let micActivo = null;
  let continuo = null;

  function escuchar(boton, alTerminar) {
    if (!SR) {
      aviso('Para dictar use Google Chrome. También puede tocar el micrófono del teclado.');
      return;
    }
    pararMic();
    const r = new SR();
    r.lang = 'es-EC';
    r.interimResults = false;
    r.maxAlternatives = 1;
    const original = boton.innerHTML;
    boton.classList.add('escuchando');
    boton.innerHTML = boton.classList.contains('mic-mini') ? '⏺' : '⏺ Escuchando… hable ahora';
    micActivo = { r, boton, original };
    r.onresult = (e) => alTerminar(e.results[0][0].transcript);
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') aviso('Debe permitir el uso del micrófono.');
      else if (e.error === 'no-speech') aviso('No se escuchó nada. Toque el micrófono e intente otra vez.');
    };
    r.onend = () => {
      if (micActivo && micActivo.r === r) {
        if (boton.isConnected) {
          boton.classList.remove('escuchando');
          boton.innerHTML = original;
        }
        micActivo = null;
      }
    };
    try {
      r.start();
    } catch {
      micActivo = null;
    }
  }

  function pararMic() {
    if (micActivo) {
      try {
        micActivo.r.abort();
      } catch {}
      micActivo = null;
    }
    if (continuo) {
      continuo.activo = false;
      try {
        continuo.r.stop();
      } catch {}
      continuo = null;
    }
  }

  function dictadoContinuo(boton) {
    if (continuo) {
      pararMic();
      boton.classList.remove('escuchando');
      boton.textContent = '🎤 Seguir dictando';
      $('#interino').textContent = '';
      return;
    }
    if (!SR) {
      aviso('Para dictar use Google Chrome. También puede tocar el micrófono del teclado.');
      return;
    }
    const r = new SR();
    r.lang = 'es-EC';
    r.continuous = true;
    r.interimResults = true;
    continuo = { r, activo: true };
    boton.classList.add('escuchando');
    boton.textContent = '⏹ Parar';
    r.onresult = (e) => {
      let interino = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) {
          const ta = $('#dictado');
          const t = res[0].transcript.trim();
          if (ta && t) {
            ta.value = ta.value && !ta.value.endsWith('\n') ? ta.value + '\n' + t : ta.value + t;
            estado.actual.dictado = ta.value;
            ta.scrollTop = ta.scrollHeight;
          }
        } else interino += res[0].transcript;
      }
      const el = $('#interino');
      if (el) el.textContent = interino;
    };
    r.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        aviso('Debe permitir el uso del micrófono.');
        if (continuo) continuo.activo = false;
      }
    };
    r.onend = () => {
      if (continuo && continuo.r === r && continuo.activo) {
        try {
          r.start();
        } catch {}
      } else if (boton.isConnected) {
        boton.classList.remove('escuchando');
        boton.textContent = '🎤 Seguir dictando';
      }
    };
    r.start();
  }

  // ------------------------------------------------------------------------ formulario de medida

  /* estado.form.unidad: 'ml' | 'm2' | 'fijo'. "Precio fijo" = un valor sin metros
     (arreglos, instalación…). Si la línea traía metros, se conservan aunque no se muestren. */
  function etiquetaPrecio(f) {
    return f.unidad === 'fijo' ? 'Valor ($)' : f.unidad === 'm2' ? 'Precio por metro cuadrado ($)' : 'Precio por metro ($)';
  }
  function leerForm() {
    const f = estado.form;
    if (!f || !$('#form-medida')) return;
    f.area = $('#f-area').value.trim();
    if ($('#f-cant')) f.cantidad = num($('#f-cant').value);
    if (f.unidad === 'fijo') f.total = num($('#f-precio').value);
    else f.precio = num($('#f-precio').value);
  }
  function actualizarResultadoForm() {
    const el = $('#f-resultado');
    if (!el || !estado.form) return;
    const f = estado.form;
    $('#et-precio').textContent = etiquetaPrecio(f);
    if (f.unidad === 'fijo') el.textContent = f.total ? `Valor: ${dinero(f.total)}` : '';
    else el.textContent = f.cantidad && f.precio ? `${dec(f.cantidad)} × ${dinero(f.precio)} = ${dinero(r2(f.cantidad * f.precio))}` : '';
  }
  function abrirForm(gi, li) {
    const p = estado.actual;
    if (li === null) {
      const ks = trabajosDe(p);
      const unidad = ks.length === 1 ? (TRABAJOS[ks[0]] || { unidad: 'fijo' }).unidad : 'ml';
      estado.form = { g: gi, l: null, area: '', cantidad: null, unidad, precio: precioSugerido(p, gi, unidad), total: null };
    } else {
      const l = p.grupos[gi].lineas[li];
      const fijo = l.precio === null || l.precio === undefined;
      const unidad = fijo ? 'fijo' : l.unidad === 'm2' ? 'm2' : 'ml';
      estado.form = { g: gi, l: li, area: l.area, cantidad: l.cantidad, unidadOriginal: l.unidad, unidad, precio: fijo ? null : l.precio, total: fijo ? l.subtotal || null : null };
    }
    render(true);
    const fm = $('#form-medida');
    if (fm) fm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function cambiarUnidadForm(u) {
    const f = estado.form;
    if (f.unidad === u) return;
    f.unidad = u;
    if (u !== 'fijo' && !f.precio) f.precio = precioSugerido(estado.actual, f.g, u);
  }

  // Pone el material elegido y, si la descripción la escribió a mano, cambia ahí el material anterior por el nuevo.
  function ponerMaterial(p, m) {
    const anterior = p.material;
    p.material = m;
    p.tipo = MATERIALES.includes(m) ? m : 'Otro';
    if (p.textoManual && p.descripcion) p.descripcion = cambiarMaterialEnTexto(p.descripcion, m, anterior);
    actualizarTextos(p);
  }

  /* En una descripción guardada (de otra proforma) cambia el nombre del material por el actual:
     "…mesones de cocina en granito" con cuarzo -> "…mesones de cocina en cuarzo". */
  function cambiarMaterialEnTexto(texto, material, anterior) {
    if (!material) return texto;
    const nombres = [...new Set([...materialesTodos(), anterior].filter(Boolean))].sort((a, b) => b.length - a.length);
    const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`(^|[^a-záéíóúñü])(${nombres.map(escapar).join('|')})(?![a-záéíóúñü])`, 'gi');
    return texto.replace(re, (_, antes, encontrado) => {
      const igual = encontrado[0] === encontrado[0].toUpperCase();
      return antes + (igual ? capitalizar(material) : material.charAt(0).toLowerCase() + material.slice(1));
    });
  }

  // Agrega lo escrito en "¿No está en la lista?" como material y lo recuerda como botón.
  function agregarMaterialPropio() {
    const inp = $('#f-material-nuevo');
    const m = inp ? capitalizar(inp.value.trim().replace(/\.$/, '')) : '';
    if (!m) return false;
    const existente = materialesTodos().find((x) => x.toLowerCase() === m.toLowerCase());
    if (!existente) {
      config.materialesPropios = [...(config.materialesPropios || []), m].slice(-12);
      escribir(CLAVE_CONFIG, config);
    }
    ponerMaterial(estado.actual, existente || m);
    guardarActual();
    render(true);
    return true;
  }

  /* Guarda la descripción para volver a usarla. Si se tomó de una guardada y se eligió
     "Corregir la guardada", la reemplaza; si no, queda como otra nueva al principio. */
  function guardarDescripcion(p) {
    const d = String(p.descripcion || '').trim().replace(/\.$/, '');
    if (!d) return;
    let lista = (config.descripciones || []).slice();
    if (estado.descReemplazar && estado.descOrigen !== null && estado.descOrigen !== undefined && lista[estado.descOrigen] !== undefined) {
      lista.splice(estado.descOrigen, 1);
    }
    lista = [d, ...lista.filter((x) => x !== d)].slice(0, MAX_DESCRIPCIONES);
    config.descripciones = lista;
    config.descripcionesUso = Object.assign({}, config.descripcionesUso, { [d]: new Date().toISOString() });
    limpiarDescripciones();
    escribir(CLAVE_CONFIG, config);
    estado.descOrigen = null;
    estado.descReemplazar = false;
  }

  // Agrega lo escrito en "¿Incluye algo más?" y lo recuerda para la próxima vez.
  function agregarIncluyePropio() {
    const inp = $('#f-otro-incluye');
    const t = inp ? inp.value.trim().replace(/\.$/, '').toLowerCase() : '';
    if (!t) return false;
    const p = estado.actual;
    const lista = incluyeDe(p).slice();
    if (!lista.includes(t)) lista.push(t);
    ponerIncluye(p, lista);
    if (!INCLUYE_OPCIONES.includes(t)) config.incluyePropios = [t, ...(config.incluyePropios || []).filter((x) => x !== t)].slice(0, 8);
    escribir(CLAVE_CONFIG, config);
    guardarActual();
    render(true);
    return true;
  }

  function guardarForm() {
    leerForm();
    const f = estado.form;
    if (!f.area) return aviso('Falta decir qué es o dónde va (cocina, baño…).'), false;
    const fijo = f.unidad === 'fijo';
    if (fijo) {
      if (!f.total) return aviso('Falta el valor.'), false;
    } else {
      if (!f.cantidad) return aviso('Faltan los metros.'), false;
      if (!f.precio) return aviso('Falta el precio por metro.'), false;
    }
    const l = fijo
      ? // precio fijo: si la línea venía con metros (p. ej. "1.80 ml = 300"), se conservan
        { area: capitalizar(f.area), cantidad: f.unidadOriginal && f.unidadOriginal !== 'fijo' ? f.cantidad : null, unidad: f.unidadOriginal && f.unidadOriginal !== 'fijo' && f.cantidad ? f.unidadOriginal : 'fijo', precio: null, subtotal: f.total }
      : { area: capitalizar(f.area), cantidad: f.cantidad, unidad: f.unidad, precio: f.precio, subtotal: r2(f.cantidad * f.precio) };
    if (!lugaresRapidos(estado.actual).some(([a]) => a.toLowerCase() === l.area.toLowerCase())) {
      config.areasPropias = [l.area, ...(config.areasPropias || []).filter((x) => x.toLowerCase() !== l.area.toLowerCase())].slice(0, 8);
      escribir(CLAVE_CONFIG, config);
    }
    const g = estado.actual.grupos[f.g];
    if (f.l === null) g.lineas.push(l);
    else g.lineas[f.l] = l;
    estado.form = null;
    guardarActual();
    render(true);
    return true;
  }

  // ------------------------------------------------------------------------ navegación de pasos

  function irA(vista) {
    if (estado.actual && (estado.vista === 'paso' || estado.vista === 'revisar')) guardarActual();
    estado.vista = vista;
    render();
  }

  function siguiente() {
    const p = estado.actual;
    const n = estado.paso;
    if (n === PASO_MATERIAL) {
      agregarMaterialPropio(); // si escribió un material y no tocó "Agregar", se agrega igual
      if (!p.material) return aviso('Toque un material o escriba cuál es.');
    }
    if (n === PASO_CLIENTE) {
      const a = $('#f-atencion').value.trim();
      if (!a) return aviso('Escriba o diga el nombre de la persona.');
      p.atencion = P.formatearAtencion(a);
      const c = $('#f-cliente').value.trim();
      p.cliente = c ? P.nombrePropio(c) : '';
    }
    if (n === PASO_DESCRIPCION) {
      if (!String(p.descripcion || '').trim()) return aviso('Toque los trabajos o escriba la descripción.');
      guardarDescripcion(p);
    }
    if (n === PASO_INCLUYE) agregarIncluyePropio();
    if (n === PASO_ENTREGA) p.tiempoEntrega = normalizarEntrega(p.tiempoEntrega) || config.entrega;
    if (n === PASO_MEDIDAS) {
      if (estado.form && !guardarForm()) return;
      const lineas = p.grupos.flatMap((g) => g.lineas);
      if (!lineas.length) return aviso('Agregue al menos una medida.');
      const sinPrecio = p.grupos.flatMap((g) => g.lineas.filter(faltaPrecio).map((l) => l.area));
      if (sinPrecio.length) return aviso(`Falta el precio de: ${sinPrecio.join(', ')}.`);
    }
    if (estado.desdeRevisar || n === PASOS) {
      estado.desdeRevisar = false;
      guardarActual(true);
      p.paso = PASOS;
      irA('revisar');
      return;
    }
    estado.paso = n + 1;
    p.paso = estado.paso;
    guardarActual();
    render();
  }

  function atras() {
    estado.form = null;
    if (estado.desdeRevisar) {
      estado.desdeRevisar = false;
      irA('revisar');
      return;
    }
    if (estado.paso === 1) {
      irA('inicio');
      return;
    }
    estado.paso--;
    render();
  }

  function abrirProforma(p) {
    estado.actual = p;
    estado.form = null;
    estado.descOrigen = null;
    estado.descReemplazar = false;
    if (p.numero) {
      estado.vista = 'revisar';
    } else {
      estado.vista = 'paso';
      estado.paso = Math.min(PASOS, Math.max(1, p.paso || 1));
    }
    render();
  }

  // ------------------------------------------------------------------------ eventos

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b) return;
    const p = estado.actual;
    const gi = b.dataset.g !== undefined ? +b.dataset.g : null;
    const li = b.dataset.l !== undefined ? +b.dataset.l : null;

    switch (b.dataset.accion) {
      case 'inicio':
        estado.desdeRevisar = false;
        estado.form = null;
        irA('inicio');
        break;
      case 'nueva':
        estado.actual = proformaNueva();
        estado.paso = 1;
        estado.desdeRevisar = false;
        estado.form = null;
        estado.descOrigen = null;
        estado.descReemplazar = false;
        irA('paso');
        break;
      case 'abrir':
        abrirProforma(proformas.find((x) => x.id === b.dataset.id));
        break;
      case 'dictar':
        estado.actual = proformaNueva();
        irA('dictar');
        break;
      case 'ajustes':
        irA('ajustes');
        break;
      case 'siguiente':
        siguiente();
        break;
      case 'atras':
        atras();
        break;
      case 'mic-campo': {
        const destino = document.getElementById(b.dataset.destino);
        escuchar(b, (t) => {
          let v = t.trim();
          if (destino.id === 'f-atencion') v = P.formatearAtencion(v);
          else if (destino.id === 'f-cliente' || destino.id === 'f-material') v = P.nombrePropio(v);
          else v = capitalizar(v);
          destino.value = destino.tagName === 'TEXTAREA' && destino.value ? destino.value + ' ' + v : v;
          destino.dispatchEvent(new Event('input', { bubbles: true }));
        });
        break;
      }
      case 'tratamiento': {
        const inp = $('#f-atencion');
        const sin = inp.value.replace(/^(arq|ing|sr|sra|srta|dr|dra|lcdo|lcda)\.?\s*/i, '');
        inp.value = b.dataset.t + ' ' + sin;
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.focus();
        break;
      }
      case 'cliente-previo': {
        const x = proformas.find((y) => y.id === b.dataset.id);
        p.atencion = x.atencion;
        p.cliente = x.cliente || '';
        $('#f-atencion').value = p.atencion;
        $('#f-cliente').value = p.cliente;
        guardarPronto();
        break;
      }
      case 'material':
        ponerMaterial(p, b.dataset.m);
        guardarActual();
        render(true);
        {
          const fc = $('.color-campo');
          if (fc) fc.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        break;
      case 'color':
        p.color = p.color === b.dataset.c ? '' : b.dataset.c;
        actualizarTextos(p);
        guardarActual();
        render(true);
        break;
      case 'incluye': {
        const lista = incluyeDe(p).slice();
        const i = lista.indexOf(b.dataset.i);
        if (i >= 0) lista.splice(i, 1);
        else lista.push(b.dataset.i);
        ponerIncluye(p, lista);
        guardarActual();
        render(true);
        break;
      }
      case 'entrega':
        p.tiempoEntrega = b.dataset.t;
        guardarActual();
        render(true);
        break;
      case 'area-otro':
        leerForm();
        estado.form.area = '';
        estado.form.areaOtro = true;
        render(true);
        {
          const fa = $('#f-area');
          fa.focus();
          fa.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
        break;
      case 'agregar-incluye':
        if (!agregarIncluyePropio()) aviso('Escriba o diga qué incluye primero.');
        break;
      case 'trabajo': {
        // Marcar / desmarcar (se pueden elegir varios).
        const ks = trabajosDe(p).slice();
        const i = ks.indexOf(b.dataset.t);
        if (i >= 0) ks.splice(i, 1);
        else ks.push(b.dataset.t);
        p.trabajos = ks;
        delete p.trabajo;
        // Si la descripción la escribió a mano, no se borra: los trabajos marcados sirven para el título y las medidas.
        if (!String(p.descripcion || '').trim()) p.textoManual = false;
        actualizarTextos(p);
        guardarActual();
        render(true);
        if (p.textoManual) aviso('Su texto no se cambió. Para armarlo con lo marcado toque “Volver a armar el texto”.', 5000);
        else if (p.descripcion) aviso(`Dirá: ${p.descripcion}.`, 5000);
        break;
      }
      case 'agregar-material':
        if (!agregarMaterialPropio()) aviso('Escriba o diga el material primero.');
        break;
      case 'ir-material':
        estado.paso = PASO_MATERIAL;
        render();
        break;
      case 'rearmar-descripcion':
        p.textoManual = false;
        actualizarTextos(p);
        guardarActual();
        render(true);
        break;
      case 'usar-descripcion': {
        const i = +b.dataset.i;
        const d = (config.descripciones || [])[i];
        if (d === undefined) break;
        p.descripcion = cambiarMaterialEnTexto(d, p.material);
        p.textoManual = true;
        estado.descOrigen = i;
        estado.descReemplazar = false;
        guardarActual();
        render(true);
        {
          const t = $('#f-descripcion');
          t.scrollIntoView({ behavior: 'smooth', block: 'center' });
          t.focus();
          t.setSelectionRange(t.value.length, t.value.length);
        }
        aviso('Lista. Cámbiele lo que haga falta.');
        break;
      }
      case 'borrar-descripcion': {
        const i = +b.dataset.i;
        const d = (config.descripciones || [])[i];
        if (d === undefined || !confirm(`¿Borrar esta descripción guardada?\n\n${d}`)) break;
        config.descripciones.splice(i, 1);
        limpiarDescripciones();
        escribir(CLAVE_CONFIG, config);
        estado.descOrigen = null;
        estado.descReemplazar = false;
        render(true);
        break;
      }
      case 'desc-modo':
        estado.descReemplazar = !!b.dataset.r;
        render(true);
        break;
      case 'nueva-medida':
        abrirForm(gi, null);
        break;
      case 'editar-medida':
        abrirForm(gi, li);
        break;
      case 'borrar-medida': {
        const l = p.grupos[gi].lineas[li];
        if (confirm(`¿Quitar "${l.area}"?`)) {
          p.grupos[gi].lineas.splice(li, 1);
          guardarActual();
          render(true);
        }
        break;
      }
      case 'area-rapida':
        leerForm();
        estado.form.area = b.dataset.a;
        if (b.dataset.u) cambiarUnidadForm(b.dataset.u);
        render(true);
        break;
      case 'unidad':
        leerForm();
        cambiarUnidadForm(b.dataset.u);
        render(true);
        break;
      case 'mic-medida':
        escuchar(b, (t) => {
          leerForm();
          const r = P.interpretar(t);
          const l = r.grupos[0] && r.grupos[0].lineas[0];
          const f = estado.form;
          if (l) {
            if (l.area && l.area !== 'Área') f.area = l.area;
            f.cantidad = l.cantidad;
            if (l.precio !== null) {
              f.unidad = l.unidad;
              f.precio = l.precio;
            } else {
              f.unidadOriginal = l.unidad;
              f.unidad = 'fijo';
              f.total = l.subtotal;
            }
          } else if (!/\d/.test(t)) {
            f.area = capitalizar(t);
          } else {
            aviso('No entendí la medida. Diga, por ejemplo: “cocina 3 metros por 120”.');
          }
          render(true);
        });
        break;
      case 'cancelar-medida':
        estado.form = null;
        render(true);
        break;
      case 'guardar-medida':
        guardarForm();
        break;
      case 'agregar-grupo': {
        if (!p.grupos[0].nombre) p.grupos[0].nombre = p.material;
        p.grupos.push({ nombre: '', lineas: p.grupos[0].lineas.map((l) => ({ area: l.area, cantidad: l.cantidad, unidad: l.unidad, precio: null, subtotal: null })) });
        if (p.grupos.length === 2) p.modo = 'opciones';
        guardarActual();
        render(true);
        aviso('Escriba el otro material y ponga los precios (toque “Cambiar”).', 5000);
        const ult = document.querySelectorAll('.g-nombre');
        if (ult.length) ult[ult.length - 1].focus();
        break;
      }
      case 'quitar-grupo':
        if (confirm('¿Quitar este material con todas sus medidas?')) {
          p.grupos.splice(gi, 1);
          if (p.grupos.length === 1) p.grupos[0].nombre = '';
          guardarActual();
          render(true);
        }
        break;
      case 'cerrar-modal':
        cerrarModal();
        break;
      case 'abrir-chrome':
        mostrarAbrirEnChrome();
        break;
      case 'copiar-enlace':
        (navigator.clipboard ? navigator.clipboard.writeText(URL_APP) : Promise.reject())
          .then(() => aviso('Enlace copiado. Péguelo en Google Chrome.'))
          .catch(() => window.prompt('Copie este enlace y ábralo en Google Chrome:', URL_APP));
        break;
      case 'enviar':
        enviarPDF();
        break;
      case 'descargar':
        descargarPDF();
        break;
      case 'ir-paso':
        estado.paso = +b.dataset.paso;
        estado.desdeRevisar = true;
        estado.form = null;
        irA('paso');
        break;
      case 'ocultar-adv':
        p.advertencias = [];
        guardarActual();
        render(true);
        break;
      case 'terminar':
        guardarActual(true);
        if (config.driveUrl) subirADrive(p);
        estado.actual = null;
        irA('inicio');
        aviso(`Proforma N.º ${numeroTxt(p.numero)} guardada ✓`);
        break;
      case 'duplicar': {
        const c = JSON.parse(JSON.stringify(p));
        Object.assign(c, { id: nuevoId(), numero: null, creada: new Date().toISOString(), fecha: hoyISO(), atencion: '', cliente: '', advertencias: [], paso: 1 });
        estado.actual = c;
        estado.paso = 1;
        estado.desdeRevisar = false;
        guardarActual();
        irA('paso');
        aviso('Copia lista. Ponga el nombre del nuevo cliente.');
        break;
      }
      case 'borrar':
        if (confirm(`¿Borrar la proforma N.º ${numeroTxt(p.numero)}? No se puede recuperar.`)) {
          proformas = proformas.filter((x) => x.id !== p.id);
          escribir(CLAVE_PROFORMAS, proformas);
          if (config.driveUrl) llamarDrive({ accion: 'eliminar', id: p.id, prefijo: `Proforma_${numeroTxt(p.numero)}_` }).catch(() => {});
          estado.actual = null;
          irA('inicio');
          aviso('Proforma borrada.');
        }
        break;
      case 'mic-continuo':
        dictadoContinuo(b);
        break;
      case 'interpretar':
        interpretarDictado();
        break;
      case 'traer-drive':
        traerDeDrive();
        break;
      case 'guardar-config':
        guardarConfig();
        break;
      case 'probar-drive':
        guardarConfig(false);
        llamarDrive({ accion: 'probar' })
          .then((j) => aviso(`Conectado a la carpeta “${j.carpeta}” ✓`))
          .catch((er) => aviso(`No se pudo conectar: ${er.message}`));
        break;
      case 'quitar-imagen':
        config[b.dataset.k] = '';
        if (b.dataset.k === 'firma') config.sinFirma = true;
        escribir(CLAVE_CONFIG, config);
        prepararImagenes();
        render(true);
        break;
      case 'exportar':
        exportar();
        break;
      case 'firma-original':
        config.firma = '';
        config.sinFirma = false;
        escribir(CLAVE_CONFIG, config);
        prepararImagenes();
        render(true);
        break;
    }
  });

  app.addEventListener('input', (e) => {
    const el = e.target;
    const p = estado.actual;
    if (el.id === 'buscar') {
      estado.filtro = el.value;
      const pos = el.selectionStart;
      render(true);
      const bb = $('#buscar');
      bb.focus();
      bb.setSelectionRange(pos, pos);
      return;
    }
    if (el.id === 'dictado' && p) {
      p.dictado = el.value;
      return;
    }
    if (['f-area', 'f-cant', 'f-precio'].includes(el.id)) {
      leerForm();
      actualizarResultadoForm();
      return;
    }
    if (!p) return;
    if (el.dataset.campoP) {
      const k = el.dataset.campoP;
      if (k === 'anticipo') p.anticipo = Math.min(100, Math.max(0, num(el.value) ?? 0));
      else p[k] = el.value;
      if (k === 'color') actualizarTextos(p);
      if (k === 'fecha') p.fechaManual = true;
      if (k === 'titulo') p.tituloManual = true;
      if (k === 'descripcion') p.textoManual = true;
      if (estado.vista === 'revisar') pintarPronto();
      guardarPronto();
      return;
    }
    if (el.dataset.campoGrupo) {
      p.grupos[+el.dataset.g].nombre = el.value;
      guardarPronto();
    }
  });

  app.addEventListener('change', (e) => {
    const el = e.target;
    if (el.name === 'modo' && estado.actual) {
      estado.actual.modo = el.value;
      guardarActual();
      render(true);
    } else if (el.id === 'importar' && el.files[0]) importar(el.files[0]);
    else if (el.dataset.imagen && el.files[0]) cargarImagen(el.files[0], el.dataset.imagen);
  });

  window.addEventListener('beforeunload', () => {
    if (estado.actual && (estado.vista === 'paso' || estado.vista === 'revisar')) guardarActual();
  });

  // ------------------------------------------------------------------------ dictado completo

  function interpretarDictado() {
    pararMic();
    const p = estado.actual;
    p.dictado = $('#dictado').value;
    if (!p.dictado.trim()) return aviso('Primero dicte o pegue el texto.');
    const r = P.interpretar(p.dictado);
    const lineas = r.grupos.flatMap((g) => g.lineas);
    if (!lineas.length) return aviso('No encontré medidas. Diga, por ejemplo: “cocina 3 metros por 120”.', 5000);
    Object.assign(p, {
      titulo: r.titulo,
      textoManual: true,
      tituloManual: true,
      tipo: r.tipo,
      material: MATERIALES.includes(r.tipo) ? r.tipo : r.tipo === 'Otro' ? '' : r.tipo,
      trabajos: [],
      cliente: r.cliente,
      atencion: r.atencion,
      descripcion: r.descripcion,
      modo: r.modo,
      grupos: r.grupos,
      tiempoEntrega: r.tiempoEntrega || p.tiempoEntrega,
      anticipo: r.anticipo ?? p.anticipo,
      advertencias: r.advertencias,
    });
    if (!p.atencion) {
      guardarActual();
      estado.paso = PASO_CLIENTE;
      estado.desdeRevisar = true;
      irA('paso');
      aviso('Falta el nombre del cliente.');
      return;
    }
    guardarActual(true);
    irA('revisar');
  }

  // ------------------------------------------------------------------------ ajustes y respaldo

  function guardarConfig(avisar = true) {
    document.querySelectorAll('[data-config]').forEach((el) => {
      const k = el.dataset.config;
      config[k] = k === 'anticipo' || k === 'siguiente' ? Math.max(0, Math.round(num(el.value) ?? CONFIG_INICIAL[k])) : el.value.trim();
    });
    config.anticipo = Math.min(100, config.anticipo);
    config.siguiente = Math.max(1, config.siguiente);
    if (escribir(CLAVE_CONFIG, config) && avisar) aviso('Ajustes guardados ✓');
  }

  function cargarImagen(archivo, clave) {
    const lector = new FileReader();
    lector.onload = () => {
      const img = new Image();
      img.onload = () => {
        const f = Math.min(1, 700 / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * f);
        c.height = Math.round(img.height * f);
        const ctx = c.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, c.width, c.height);
        ctx.drawImage(img, 0, 0, c.width, c.height);
        config[clave] = c.toDataURL('image/jpeg', 0.9);
        if (escribir(CLAVE_CONFIG, config)) aviso('Imagen guardada ✓');
        prepararImagenes();
        render(true);
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  }

  function exportar() {
    const datos = { app: 'proformas-gv-marmol', version: 2, exportado: new Date().toISOString(), config, proformas };
    descargarBlob(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }), `respaldo_proformas_${hoyISO()}.json`);
  }

  function importar(archivo) {
    const lector = new FileReader();
    lector.onload = () => {
      try {
        const d = JSON.parse(lector.result);
        if (!Array.isArray(d.proformas)) throw new Error('formato');
        const ids = new Set(proformas.map((p) => p.id));
        const nuevas = d.proformas.filter((p) => p && p.id && !ids.has(p.id));
        proformas = proformas.concat(nuevas);
        if (d.config && confirm('¿Cargar también los ajustes (datos de la empresa y firma)?')) config = Object.assign({}, CONFIG_INICIAL, d.config);
        config.siguiente = Math.max(config.siguiente || 1, Math.max(0, ...proformas.map((p) => p.numero || 0)) + 1);
        escribir(CLAVE_PROFORMAS, proformas);
        escribir(CLAVE_CONFIG, config);
        prepararImagenes();
        aviso(`${nuevas.length} proforma(s) cargadas.`);
        render();
      } catch {
        aviso('El archivo no es un respaldo válido.');
      }
    };
    lector.readAsText(archivo);
  }

  prepararImagenes();
  render();
})();
