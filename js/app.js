/* Proformas GV Mármol — aplicación en pasos guiados, pensada para usarse fácil en el celular.
   Sin servidor: los datos quedan en el navegador y, si se configura, en Google Drive. */
(function () {
  'use strict';

  const P = window.ProformaParser;
  const CLAVE_PROFORMAS = 'gv_proformas';
  const CLAVE_CONFIG = 'gv_config';

  const CONFIG_INICIAL = {
    empresa: 'GV MÁRMOL',
    servicios: 'Granito, Grano Lavado, Mármol, Porcelanato',
    direccion: 'Calle anagaes N 52-521',
    telefonos: '2416481 / 0988007005',
    email: 'gvmarmol@hotmail.com',
    ruc: '1712721255001',
    contratista: 'Gustavo Vega',
    nota: 'En caso de que se produzca cualquier cambio o modificación especificada en esta proforma, resultará en un aumento en el costo o el valor asociado con nuestro producto/servicio.',
    entrega: '7 días',
    anticipo: 70,
    incluye: 'materiales, transporte y mano de obra',
    siguiente: 1,
    firma: '',
    logo: '',
    driveUrl: '',
    driveClave: '',
  };

  const MATERIALES = ['Piedra sinterizada', 'Cuarzo', 'Granito', 'Mármol', 'Porcelanato', 'Piedra sinterizada o cuarzo'];
  const TRABAJOS = {
    cocina: { etiqueta: 'Mesones de cocina', frase: 'mesones de cocina', titulo: 'mesones', unidad: 'ml' },
    bano: { etiqueta: 'Mesones de baño', frase: 'mesones de baño', titulo: 'mesones', unidad: 'ml' },
    cocinabano: { etiqueta: 'Cocina y baños', frase: 'mesones de cocina y baños', titulo: 'mesones', unidad: 'ml' },
    counter: { etiqueta: 'Counter o cascada', frase: 'counter', titulo: 'counter', unidad: 'ml' },
    paredes: { etiqueta: 'Paredes (revestimiento)', frase: 'revestimiento de paredes', titulo: 'revestimiento', unidad: 'm2' },
    pisos: { etiqueta: 'Pisos', frase: 'pisos', titulo: 'pisos', unidad: 'm2' },
    gradas: { etiqueta: 'Gradas', frase: 'gradas', titulo: 'gradas', unidad: 'ml' },
    otro: { etiqueta: 'Otro trabajo', frase: '', titulo: '', unidad: 'ml' },
  };
  const AREAS_RAPIDAS = ['Cocina', 'Baño', 'Isla', 'Cascada', 'Backsplash', 'Counter', 'Pared', 'Piso'];
  const UNIDAD_CORTA = { ml: 'm', m2: 'm²', u: 'u' };
  const UNIDAD_HOJA = { ml: 'ml', m2: 'm²', u: 'u' };
  const PREGUNTAS = { 1: '¿Para quién es la proforma?', 2: '¿Qué material?', 3: '¿Qué trabajo es?', 4: 'Medidas y precios' };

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
      trabajo: '',
      tipo: '',
      titulo: '',
      textoManual: false,
      cliente: '',
      atencion: '',
      descripcion: '',
      incluye: config.incluye,
      modo: 'suma',
      grupos: [{ nombre: '', lineas: [] }],
      tiempoEntrega: config.entrega,
      anticipo: config.anticipo,
      dictado: '',
      advertencias: [],
      paso: 1,
    };
  }

  function actualizarTextos(p) {
    if (p.textoManual) return;
    const t = TRABAJOS[p.trabajo];
    const mat = (p.material || '').toLowerCase();
    if (!t || p.trabajo === 'otro') {
      p.titulo = mat || p.titulo;
      return;
    }
    p.descripcion = `Fabricación e instalación de ${t.frase}${mat ? ' en ' + mat : ''}`;
    p.titulo = mat ? `${t.titulo} de ${mat}` : t.titulo;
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
        ok({ data: atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), w: c.width, h: c.height });
      };
      img.onerror = () => ok(null);
      img.src = dataURL;
    });
  }
  let imagenesPDF = { firma: null, logo: null };
  let imagenesListas = Promise.resolve();
  function prepararImagenes() {
    imagenesListas = Promise.all([jpegDesde(config.firma), jpegDesde(config.logo)]).then(([firma, logo]) => (imagenesPDF = { firma, logo }));
  }

  const nombreArchivo = (p) => `Proforma_${numeroTxt(p.numero)}_${slug(p.cliente || p.atencion)}_${p.fecha}`;

  async function obtenerPDF(p) {
    await imagenesListas;
    return new Blob([window.ProformaPDF.generar(p, config, imagenesPDF)], { type: 'application/pdf' });
  }

  function descargarBlob(blob, nombre) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  }

  async function enviarPDF() {
    const p = estado.actual;
    guardarActual(true);
    const blob = await obtenerPDF(p);
    const nombre = nombreArchivo(p) + '.pdf';
    const archivo = new File([blob], nombre, { type: 'application/pdf' });
    if (navigator.canShare && navigator.canShare({ files: [archivo] })) {
      try {
        await navigator.share({ files: [archivo], title: nombre });
      } catch (e) {
        if (e.name !== 'AbortError') {
          descargarBlob(blob, nombre);
          aviso('Se guardó el PDF en Descargas. Ábralo y envíelo por WhatsApp.');
        }
      }
    } else {
      descargarBlob(blob, nombre);
      aviso('Se guardó el PDF en Descargas. Ábralo y envíelo por WhatsApp.');
    }
    subirADrive(p, blob);
  }

  async function descargarPDF() {
    const p = estado.actual;
    guardarActual(true);
    const blob = await obtenerPDF(p);
    descargarBlob(blob, nombreArchivo(p) + '.pdf');
    aviso('PDF guardado en Descargas.');
    subirADrive(p, blob);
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

  function htmlHoja(p) {
    const t = totales(p);
    const opciones = esOpciones(p);
    const unidades = new Set(p.grupos.flatMap((g) => g.lineas.map((l) => l.unidad)));
    const colPrecio = unidades.size === 1 && unidades.has('m2') ? 'Valor por m²' : unidades.size === 1 && unidades.has('ml') ? 'Valor por ml' : 'Valor unitario';
    const servicios = config.servicios.split(',').map((s) => s.trim()).filter(Boolean);
    const desc = (p.descripcion || '').trim().replace(/\.?$/, p.descripcion ? '.' : '');
    const incluye = p.incluye && !/incluye/i.test(desc) ? ` Incluye: ${p.incluye}.` : '';
    let filas = '';
    p.grupos.forEach((g, gi) => {
      if (p.grupos.length > 1 || g.nombre) {
        const et = opciones ? `Opción ${gi + 1}${g.nombre ? ': ' + g.nombre : ''}` : g.nombre || `Material ${gi + 1}`;
        filas += `<tr class="h-grupo"><td colspan="4">${esc(et)}</td></tr>`;
      }
      g.lineas.forEach((l) => {
        filas += `<tr><td>${esc(l.area)}</td>
          <td class="num">${l.cantidad !== null && l.cantidad !== undefined ? dec(l.cantidad) + ' ' + UNIDAD_HOJA[l.unidad] : ''}</td>
          <td class="num">${l.precio !== null && l.precio !== undefined ? dinero(l.precio) : '—'}</td>
          <td class="num">${dinero(subtotalLinea(l))}</td></tr>`;
      });
      if (opciones) filas += `<tr class="h-total-op"><td colspan="3">Total opción ${gi + 1}</td><td class="num">${dinero(t.porGrupo[gi])}</td></tr>`;
    });
    if (!opciones) filas += `<tr class="h-total"><td colspan="3">TOTAL</td><td class="num">${dinero(t.general)}</td></tr>`;
    const partes = config.empresa.split(' ');
    const logo = config.logo ? `<img src="${esc(config.logo)}" alt="Logo">` : `<div class="h-ovalo"><span>${esc(partes[0])}</span><span>${esc(partes.slice(1).join(' '))}</span></div>`;
    return `
      <table class="h-layout h-encabezado"><tr>
        <td class="h-logo">${logo}</td>
        <td class="h-der"><ul class="h-servicios">${servicios.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></td>
      </tr></table>
      <table class="h-layout h-contacto"><tr>
        <td><b>Dir. :</b> ${esc(config.direccion)}<br><b>Telf. :</b> ${esc(config.telefonos)}</td>
        <td><b>E-mail:</b> <span class="h-email">${esc(config.email)}</span><br><b>RUC:</b> ${esc(config.ruc)}</td>
      </tr></table>
      <h1 class="h-titulo">PROFORMA DE ${esc((p.titulo || '').toUpperCase())}</h1>
      <table class="h-layout h-meta"><tr>
        <td>${p.cliente ? `<p><b>Cliente:</b> ${esc(p.cliente)}</p>` : ''}<p><b>Atención:</b> ${esc(p.atencion)}</p><p><b>Fecha:</b> ${esc(fechaLarga(p.fecha))}</p></td>
        <td class="h-der h-numero">Proforma N.º ${numeroTxt(p.numero)}</td>
      </tr></table>
      ${desc || incluye ? `<p class="h-desc"><b>Descripción:</b><br>${esc(desc)}${esc(incluye)}</p>` : ''}
      <table class="h-tabla"><thead><tr><th>Área</th><th class="num">Cantidad</th><th class="num">${colPrecio}</th><th class="num">Subtotal</th></tr></thead><tbody>${filas}</tbody></table>
      ${opciones ? '<p class="h-nota-op">Los valores corresponden a opciones alternativas; el cliente elige una.</p>' : ''}
      <p class="h-nota"><b>Nota:</b> ${esc(config.nota)} Tiempo aproximado de entrega: ${esc(p.tiempoEntrega || config.entrega)}.</p>
      <table class="h-layout h-pie"><tr>
        <td class="h-pago"><b>Forma de pago:</b><br>${esc(p.anticipo)}% Inicio de obra<br>${esc(100 - (Number(p.anticipo) || 0))}% Contra entrega</td>
        <td class="h-firma">${config.firma ? `<img src="${esc(config.firma)}" alt="Firma">` : ''}<div class="h-linea"></div><p><b>${esc(config.contratista)}</b><br>Contratista</p></td>
      </tr></table>`;
  }

  function ajustarHoja() {
    const marco = $('.hoja-marco');
    const hoja = $('#hoja');
    if (!marco || !hoja) return;
    const s = Math.min(1, marco.clientWidth / 816);
    hoja.style.transform = `scale(${s})`;
    marco.style.height = Math.ceil(hoja.offsetHeight * s) + 'px';
  }
  function pintarHoja() {
    const h = $('#hoja');
    if (h && estado.actual) {
      h.innerHTML = htmlHoja(estado.actual);
      ajustarHoja();
    }
  }
  window.addEventListener('resize', ajustarHoja);

  // ------------------------------------------------------------------------ pantallas

  function cabecera() {
    return `<header class="barra">
      <div class="marca"><span class="logo-mini">GV</span><span class="marca-texto">Proformas<small>GV Mármol</small></span></div>
      ${estado.vista !== 'inicio' ? '<button class="btn-inicio" data-accion="inicio">🏠 Inicio</button>' : ''}
    </header>`;
  }

  function render(mantenerScroll = false) {
    pararMic();
    const scroll = window.scrollY;
    const v = estado.vista;
    const cuerpo = v === 'paso' ? vPaso() : v === 'revisar' ? vRevisar() : v === 'dictar' ? vDictar() : v === 'ajustes' ? vAjustes() : vInicio();
    app.innerHTML = cabecera() + `<main class="vista-${v}">${cuerpo}</main>`;
    if (v === 'revisar') pintarHoja();
    if (v === 'paso' && estado.paso === 4) actualizarResultadoForm();
    window.scrollTo(0, mantenerScroll ? scroll : 0);
  }

  function vInicio() {
    const f = estado.filtro.toLowerCase();
    const lista = [...proformas]
      .sort((a, b) => (b.actualizada || b.creada || '').localeCompare(a.actualizada || a.creada || ''))
      .filter((p) => !f || [p.cliente, p.atencion, p.titulo, numeroTxt(p.numero)].join(' ').toLowerCase().includes(f));
    return `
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
    if (n === 1) {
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
    } else if (n === 2) {
      const otro = p.material && !MATERIALES.includes(p.material);
      cuerpo = `
        <p class="sub">Toque una opción.</p>
        <div class="tiles">
          ${MATERIALES.map((m) => `<button class="tile ${p.material === m ? 'sel' : ''}" data-accion="material" data-m="${m}">${m}</button>`).join('')}
          <button class="tile ${otro || estado.materialOtro ? 'sel' : ''}" data-accion="material" data-m="">Otro material</button>
        </div>
        ${
          otro || estado.materialOtro
            ? `<div class="campo"><label for="f-material">¿Cuál material?</label><div class="con-mic"><input id="f-material" data-campo-p="material" value="${esc(otro ? p.material : '')}" autocomplete="off">${micBoton('f-material', 'material')}</div></div>`
            : ''
        }`;
    } else if (n === 3) {
      cuerpo = `
        <p class="sub">Toque una opción.</p>
        <div class="tiles">
          ${Object.entries(TRABAJOS)
            .map(([k, t]) => `<button class="tile ${p.trabajo === k ? 'sel' : ''}" data-accion="trabajo" data-t="${k}">${t.etiqueta}</button>`)
            .join('')}
        </div>
        ${
          p.trabajo === 'otro'
            ? `<div class="campo"><label for="f-descripcion">Describa el trabajo</label><div class="con-mic"><textarea id="f-descripcion" data-campo-p="descripcion" rows="3" placeholder="Ej.: Fabricación e instalación de mesón de bar">${esc(p.descripcion)}</textarea>${micBoton('f-descripcion', 'trabajo')}</div></div>`
            : ''
        }`;
    } else {
      cuerpo = vMedidas(p);
    }
    const etiquetaSig = estado.desdeRevisar ? '✔ Ver la proforma' : n === 4 ? '✔ Terminar' : 'Siguiente ▶';
    return `
      <div class="progreso">${[1, 2, 3, 4].map((i) => `<span class="${i < n ? 'hecho' : i === n ? 'actual' : ''}"></span>`).join('')}</div>
      <p class="paso-num">Paso ${n} de 4</p>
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
            : `${l.cantidad !== null && l.cantidad !== undefined ? dec(l.cantidad) + ' ' + UNIDAD_CORTA[l.unidad] + ' · ' : ''}valor total`;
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
        <p class="sub centro">Ejemplo: “cocina 3 punto 20 metros por 120”</p>
        <label class="et" for="f-area">¿Dónde va?</label>
        <div class="chips">${AREAS_RAPIDAS.map((a) => `<button class="chip ${f.area === a ? 'sel' : ''}" data-accion="area-rapida" data-a="${a}">${a}</button>`).join('')}</div>
        <div class="con-mic"><input id="f-area" value="${esc(f.area)}" placeholder="Otro lugar" autocomplete="off">${micBoton('f-area', 'lugar')}</div>
        <label class="et" for="f-cant">¿Cuántos metros?</label>
        <input id="f-cant" class="num-grande" inputmode="decimal" value="${f.cantidad ?? ''}" placeholder="0.00" autocomplete="off">
        <div class="segmento">
          <button class="${f.unidad === 'ml' ? 'sel' : ''}" data-accion="unidad" data-u="ml">Metros lineales</button>
          <button class="${f.unidad === 'm2' ? 'sel' : ''}" data-accion="unidad" data-u="m2">Metros cuadrados</button>
        </div>
        <label class="et" for="f-precio" id="et-precio">${f.esTotal ? 'Valor total ($)' : f.unidad === 'm2' ? 'Precio por metro cuadrado ($)' : 'Precio por metro ($)'}</label>
        <input id="f-precio" class="num-grande" inputmode="decimal" value="${(f.esTotal ? f.total : f.precio) ?? ''}" placeholder="$" autocomplete="off">
        <label class="check"><input type="checkbox" id="f-estotal" ${f.esTotal ? 'checked' : ''}><span>Es un valor total (no es por metro)</span></label>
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
        <button class="btn-grande" data-accion="ir-paso" data-paso="1">👤 Cliente</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="2">🪨 Material</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="3">🛠 Trabajo</button>
        <button class="btn-grande" data-accion="ir-paso" data-paso="4">📏 Medidas</button>
      </div>
      <details class="mas">
        <summary>Más opciones (fecha, entrega, texto)</summary>
        <div class="campo"><label>Fecha</label><input type="date" data-campo-p="fecha" value="${esc(p.fecha)}"></div>
        <div class="campo"><label>Tiempo de entrega</label><input data-campo-p="tiempoEntrega" value="${esc(p.tiempoEntrega)}"></div>
        <div class="campo"><label>Anticipo al inicio de obra (%)</label><input data-campo-p="anticipo" inputmode="numeric" value="${esc(p.anticipo)}"></div>
        <div class="campo"><label>Título: “Proforma de…”</label><input data-campo-p="titulo" value="${esc(p.titulo)}"></div>
        <div class="campo"><label>Descripción</label><textarea data-campo-p="descripcion" rows="3">${esc(p.descripcion)}</textarea></div>
        <div class="campo"><label>Incluye</label><input data-campo-p="incluye" value="${esc(p.incluye)}"></div>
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
        ${campo('empresa', 'Nombre (logo)')}${campo('servicios', 'Servicios (separados por coma)')}${campo('direccion', 'Dirección')}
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
          <div><b>Firma</b>${c.firma ? `<img src="${esc(c.firma)}" alt="Firma">` : '<span class="sub">Sin firma</span>'}
            <label class="btn-grande">Subir firma<input type="file" accept="image/*" data-imagen="firma" hidden></label>
            ${c.firma ? '<button class="btn-sec peligro" data-accion="quitar-imagen" data-k="firma">Quitar</button>' : ''}</div>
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

  function leerForm() {
    const f = estado.form;
    if (!f || !$('#form-medida')) return;
    f.area = $('#f-area').value.trim();
    f.cantidad = num($('#f-cant').value);
    f.esTotal = $('#f-estotal').checked;
    if (f.esTotal) f.total = num($('#f-precio').value);
    else f.precio = num($('#f-precio').value);
  }
  function actualizarResultadoForm() {
    const el = $('#f-resultado');
    if (!el || !estado.form) return;
    const f = estado.form;
    $('#et-precio').textContent = f.esTotal ? 'Valor total ($)' : f.unidad === 'm2' ? 'Precio por metro cuadrado ($)' : 'Precio por metro ($)';
    if (f.esTotal) el.textContent = f.total ? `Valor: ${dinero(f.total)}` : '';
    else el.textContent = f.cantidad && f.precio ? `${dec(f.cantidad)} × ${dinero(f.precio)} = ${dinero(r2(f.cantidad * f.precio))}` : '';
  }
  function abrirForm(gi, li) {
    const p = estado.actual;
    if (li === null) {
      const unidad = (TRABAJOS[p.trabajo] || {}).unidad || 'ml';
      estado.form = { g: gi, l: null, area: '', cantidad: null, unidad, precio: precioSugerido(p, gi, unidad), total: null, esTotal: false };
    } else {
      const l = p.grupos[gi].lineas[li];
      const esTotal = l.precio === null || l.precio === undefined;
      estado.form = { g: gi, l: li, area: l.area, cantidad: l.cantidad, unidad: l.unidad, precio: esTotal ? precioSugerido(p, gi, l.unidad) : l.precio, total: esTotal ? l.subtotal || null : null, esTotal: esTotal && !!l.subtotal };
    }
    render(true);
    const fm = $('#form-medida');
    if (fm) fm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
  function guardarForm() {
    leerForm();
    const f = estado.form;
    if (!f.area) return aviso('Falta decir dónde va (cocina, baño…).'), false;
    if (f.esTotal) {
      if (!f.total) return aviso('Falta el valor total.'), false;
    } else {
      if (!f.cantidad) return aviso('Faltan los metros.'), false;
      if (!f.precio) return aviso('Falta el precio por metro.'), false;
    }
    const l = {
      area: capitalizar(f.area),
      cantidad: f.cantidad,
      unidad: f.unidad,
      precio: f.esTotal ? null : f.precio,
      subtotal: f.esTotal ? f.total : r2(f.cantidad * f.precio),
    };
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
    if (n === 1) {
      const a = $('#f-atencion').value.trim();
      if (!a) return aviso('Escriba o diga el nombre de la persona.');
      p.atencion = P.formatearAtencion(a);
      const c = $('#f-cliente').value.trim();
      p.cliente = c ? P.nombrePropio(c) : '';
    }
    if (n === 2 && !p.material) return aviso('Toque un material.');
    if (n === 3 && !p.trabajo) return aviso('Toque el tipo de trabajo.');
    if (n === 4) {
      if (estado.form && !guardarForm()) return;
      const lineas = p.grupos.flatMap((g) => g.lineas);
      if (!lineas.length) return aviso('Agregue al menos una medida.');
      const sinPrecio = p.grupos.flatMap((g) => g.lineas.filter(faltaPrecio).map((l) => l.area));
      if (sinPrecio.length) return aviso(`Falta el precio de: ${sinPrecio.join(', ')}.`);
    }
    if (estado.desdeRevisar || n === 4) {
      estado.desdeRevisar = false;
      guardarActual(true);
      p.paso = 5;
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
    estado.materialOtro = false;
    if (p.numero) {
      estado.vista = 'revisar';
    } else {
      estado.vista = 'paso';
      estado.paso = Math.min(4, Math.max(1, p.paso || 1));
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
        estado.materialOtro = false;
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
        if (!b.dataset.m) {
          estado.materialOtro = true;
          if (MATERIALES.includes(p.material)) p.material = '';
          render(true);
          $('#f-material').focus();
          break;
        }
        estado.materialOtro = false;
        p.material = b.dataset.m;
        p.tipo = b.dataset.m;
        actualizarTextos(p);
        guardarActual();
        render(true);
        setTimeout(siguiente, 250);
        break;
      case 'trabajo':
        p.trabajo = b.dataset.t;
        if (p.trabajo === 'otro') {
          if (!p.textoManual) p.descripcion = '';
          actualizarTextos(p);
          render(true);
          $('#f-descripcion').focus();
          break;
        }
        actualizarTextos(p);
        guardarActual();
        render(true);
        setTimeout(siguiente, 250);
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
        render(true);
        break;
      case 'unidad':
        leerForm();
        estado.form.unidad = b.dataset.u;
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
            f.unidad = l.unidad;
            if (l.precio !== null) {
              f.precio = l.precio;
              f.esTotal = false;
            } else {
              f.total = l.subtotal;
              f.esTotal = true;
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
        escribir(CLAVE_CONFIG, config);
        prepararImagenes();
        render(true);
        break;
      case 'exportar':
        exportar();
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
    if (['f-area', 'f-cant', 'f-precio', 'f-estotal'].includes(el.id)) {
      leerForm();
      actualizarResultadoForm();
      return;
    }
    if (!p) return;
    if (el.dataset.campoP) {
      const k = el.dataset.campoP;
      if (k === 'anticipo') p.anticipo = Math.min(100, Math.max(0, num(el.value) ?? 0));
      else p[k] = el.value;
      if (k === 'material') {
        p.tipo = 'Otro';
        actualizarTextos(p);
      }
      if ((k === 'titulo' || k === 'descripcion') && estado.vista === 'revisar') p.textoManual = true;
      if (estado.vista === 'revisar') pintarHoja();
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
    if (el.id === 'f-estotal') {
      leerForm();
      const f = estado.form;
      $('#f-precio').value = (f.esTotal ? f.total : f.precio) ?? '';
      leerForm();
      actualizarResultadoForm();
    } else if (el.name === 'modo' && estado.actual) {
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
      tipo: r.tipo,
      material: MATERIALES.includes(r.tipo) ? r.tipo : r.tipo === 'Otro' ? '' : r.tipo,
      trabajo: 'otro',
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
      estado.paso = 1;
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
