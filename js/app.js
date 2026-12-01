/* Proformas GV Mármol — aplicación (sin servidor, datos en el navegador). */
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
    } catch (e) {
      aviso('No se pudo guardar: el almacenamiento del navegador está lleno.');
      return false;
    }
  }

  let config = Object.assign({}, CONFIG_INICIAL, leer(CLAVE_CONFIG, {}));
  let proformas = leer(CLAVE_PROFORMAS, []);

  const estado = { vista: 'lista', actual: null, filtro: '' };

  // ------------------------------------------------------------------------ utilidades

  const $ = (sel, raiz = document) => raiz.querySelector(sel);
  const app = $('#app');

  function esc(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function num(v) {
    if (v === null || v === undefined) return null;
    const t = String(v).trim().replace(/\s/g, '').replace(',', '.');
    if (t === '') return null;
    const n = Number(t);
    return Number.isFinite(n) ? n : null;
  }
  const r2 = P.redondear;
  function dinero(n) {
    return '$ ' + (n || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  function cantidadTxt(n) {
    return n === null || n === undefined ? '' : Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }
  const UNIDAD = { ml: 'ml', m2: 'm²', u: 'u' };
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  function hoyISO() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
  function fechaLarga(iso) {
    const [a, m, d] = (iso || hoyISO()).split('-').map(Number);
    return `${String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`;
  }
  function numeroTxt(n) {
    return n ? String(n).padStart(4, '0') : '----';
  }
  function slug(s) {
    return (
      String(s || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^A-Za-z0-9]+/g, '_')
        .replace(/^_+|_+$/g, '') || 'Cliente'
    );
  }
  function nuevoId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  }

  let avisoTimer;
  function aviso(msg) {
    const el = $('#aviso');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(avisoTimer);
    avisoTimer = setTimeout(() => (el.hidden = true), 3200);
  }

  // ------------------------------------------------------------------------ cálculos

  function subtotalLinea(l) {
    if (l.precio !== null && l.precio !== undefined && l.cantidad !== null && l.cantidad !== undefined) return r2(l.cantidad * l.precio);
    return l.subtotal ?? 0;
  }
  function totalGrupo(g) {
    return r2(g.lineas.reduce((a, l) => a + (subtotalLinea(l) || 0), 0));
  }
  function totales(p) {
    const porGrupo = p.grupos.map(totalGrupo);
    return { porGrupo, general: r2(porGrupo.reduce((a, b) => a + b, 0)) };
  }
  function esOpciones(p) {
    return p.grupos.length > 1 && p.modo === 'opciones';
  }

  // ------------------------------------------------------------------------ proformas

  function proformaNueva() {
    return {
      id: nuevoId(),
      numero: null,
      creada: new Date().toISOString(),
      actualizada: null,
      fecha: hoyISO(),
      tipo: 'Piedra sinterizada',
      titulo: 'piedra sinterizada',
      tituloAuto: true,
      cliente: '',
      atencion: '',
      descripcion: '',
      incluye: config.incluye,
      modo: 'suma',
      grupos: [{ nombre: '', lineas: [lineaNueva()] }],
      tiempoEntrega: config.entrega,
      anticipo: config.anticipo,
      dictado: '',
      advertencias: [],
    };
  }
  function lineaNueva() {
    return { area: '', cantidad: null, unidad: 'ml', precio: null, subtotal: null };
  }

  let guardarTimer;
  function guardarPronto() {
    clearTimeout(guardarTimer);
    guardarTimer = setTimeout(guardarActual, 500);
  }
  function guardarActual() {
    const p = estado.actual;
    if (!p) return;
    clearTimeout(guardarTimer);
    if (!p.numero) {
      p.numero = config.siguiente || 1;
      config.siguiente = p.numero + 1;
      escribir(CLAVE_CONFIG, config);
      const n = $('#num-proforma');
      if (n) n.textContent = numeroTxt(p.numero);
    }
    p.actualizada = new Date().toISOString();
    p.grupos.forEach((g) => g.lineas.forEach((l) => (l.subtotal = subtotalLinea(l))));
    const i = proformas.findIndex((x) => x.id === p.id);
    if (i >= 0) proformas[i] = p;
    else proformas.unshift(p);
    if (escribir(CLAVE_PROFORMAS, proformas)) {
      const e = $('#estado-guardado');
      if (e) e.textContent = 'Guardado ✓';
    }
  }

  // ------------------------------------------------------------------------ hoja (PDF)

  function htmlHoja(p) {
    const t = totales(p);
    const opciones = esOpciones(p);
    const unidades = new Set(p.grupos.flatMap((g) => g.lineas.map((l) => l.unidad)));
    const colPrecio = unidades.size === 1 && unidades.has('m2') ? 'Valor por m²' : unidades.size === 1 && unidades.has('ml') ? 'Valor por ml' : 'Valor unitario';
    const servicios = config.servicios.split(',').map((s) => s.trim()).filter(Boolean);
    const incluye = p.incluye && !/incluye/i.test(p.descripcion) ? ` Incluye: ${p.incluye}.` : '';
    const desc = (p.descripcion || '').trim().replace(/\.?$/, p.descripcion ? '.' : '');

    let filas = '';
    p.grupos.forEach((g, gi) => {
      if (p.grupos.length > 1 || g.nombre) {
        const etiqueta = opciones ? `Opción ${gi + 1}${g.nombre ? ': ' + g.nombre : ''}` : g.nombre || `Material ${gi + 1}`;
        filas += `<tr class="h-grupo"><td colspan="4">${esc(etiqueta)}</td></tr>`;
      }
      g.lineas.forEach((l) => {
        if (!l.area && l.cantidad === null && l.precio === null && !l.subtotal) return;
        filas += `<tr>
          <td>${esc(l.area)}</td>
          <td class="num">${l.cantidad !== null ? cantidadTxt(l.cantidad) + ' ' + UNIDAD[l.unidad] : ''}</td>
          <td class="num">${l.precio !== null && l.precio !== undefined ? dinero(l.precio) : '—'}</td>
          <td class="num">${dinero(subtotalLinea(l))}</td>
        </tr>`;
      });
      if (opciones) {
        filas += `<tr class="h-total-op"><td colspan="3">Total opción ${gi + 1}</td><td class="num">${dinero(t.porGrupo[gi])}</td></tr>`;
      }
    });
    if (!opciones) filas += `<tr class="h-total"><td colspan="3">TOTAL</td><td class="num">${dinero(t.general)}</td></tr>`;

    const logo = config.logo
      ? `<img src="${esc(config.logo)}" alt="Logo">`
      : `<div class="h-ovalo"><span>${esc(config.empresa.split(' ')[0] || '')}</span><span>${esc(config.empresa.split(' ').slice(1).join(' '))}</span></div>`;
    const firma = config.firma ? `<img src="${esc(config.firma)}" alt="Firma">` : '';

    // Maquetación con tablas: así también se ve bien en el PDF que genera Google Drive.
    return `
      <table class="h-layout h-encabezado"><tr>
        <td class="h-logo">${logo}</td>
        <td class="h-der"><ul class="h-servicios">${servicios.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></td>
      </tr></table>
      <table class="h-layout h-contacto"><tr>
        <td><b>Dir.:</b> ${esc(config.direccion)}<br><b>Telf.:</b> ${esc(config.telefonos)}</td>
        <td class="h-der"><b>E-mail:</b> ${esc(config.email)}<br><b>RUC:</b> ${esc(config.ruc)}</td>
      </tr></table>
      <h1 class="h-titulo">PROFORMA DE ${esc((p.titulo || '').toUpperCase())}</h1>
      <table class="h-layout h-meta"><tr>
        <td>
          ${p.cliente ? `<p><b>Cliente:</b> ${esc(p.cliente)}</p>` : ''}
          <p><b>Atención:</b> ${esc(p.atencion)}</p>
          <p><b>Fecha:</b> ${esc(fechaLarga(p.fecha))}</p>
        </td>
        <td class="h-der h-numero">Proforma N.º <span id="num-proforma">${numeroTxt(p.numero)}</span></td>
      </tr></table>
      ${desc || incluye ? `<p class="h-desc"><b>Descripción:</b> ${esc(desc)}${esc(incluye)}</p>` : ''}
      <table class="h-tabla">
        <thead><tr><th>Área</th><th class="num">Cantidad</th><th class="num">${colPrecio}</th><th class="num">Subtotal</th></tr></thead>
        <tbody>${filas}</tbody>
      </table>
      ${opciones ? '<p class="h-nota-op">Los valores corresponden a opciones alternativas; el cliente elige una.</p>' : ''}
      <p class="h-nota"><b>Nota:</b> ${esc(config.nota)} Tiempo aproximado de entrega: ${esc(p.tiempoEntrega || config.entrega)}.</p>
      <table class="h-layout h-pie"><tr>
        <td class="h-pago"><b>Forma de pago:</b><br>${esc(p.anticipo)}% inicio de obra<br>${esc(100 - (Number(p.anticipo) || 0))}% contra entrega</td>
        <td class="h-firma">${firma}<div class="h-linea"></div><p>${esc(config.contratista)}<br><small>Contratista</small></p></td>
      </tr></table>`;
  }

  function nombreArchivo(p) {
    return `Proforma_${numeroTxt(p.numero)}_${slug(p.cliente || p.atencion)}_${p.fecha}`;
  }

  // HTML completo (con sus estilos) para que Google Drive lo convierta en PDF.
  function htmlParaDrive(p) {
    let css = '';
    for (const hoja of document.styleSheets) {
      try {
        for (const r of hoja.cssRules) {
          if (r.selectorText && /\.h-|\.hoja/.test(r.selectorText)) css += r.cssText + '\n';
        }
      } catch {}
    }
    css += ':root{--gris-claro:#7f8c90;--borde:#d5d9db}.hoja{border:0;box-shadow:none;max-width:none;padding:0}';
    return `<!doctype html><html><head><meta charset="utf-8"><style>${css}</style></head><body><div class="hoja">${htmlHoja(p)}</div></body></html>`;
  }

  // ------------------------------------------------------------------------ Google Drive

  async function llamarDrive(datos) {
    if (!config.driveUrl) throw new Error('Google Drive no está configurado');
    const r = await fetch(config.driveUrl, { method: 'POST', body: JSON.stringify(Object.assign({ clave: config.driveClave }, datos)) });
    const j = await r.json();
    if (!j.ok) throw new Error(j.error || 'respuesta inválida');
    return j;
  }

  async function subirADrive(p) {
    if (!config.driveUrl || !p) return;
    try {
      await llamarDrive({ accion: 'guardar', proforma: p, html: htmlParaDrive(p), nombre: nombreArchivo(p), prefijo: `Proforma_${numeroTxt(p.numero)}_` });
      aviso(`Proforma N.º ${numeroTxt(p.numero)} guardada en Google Drive ✓`);
    } catch (e) {
      aviso(`No se pudo subir a Drive (${e.message}). Quedó guardada en este equipo.`);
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
      const maxNum = Math.max(0, ...proformas.map((p) => p.numero || 0));
      config.siguiente = Math.max(config.siguiente || 1, maxNum + 1);
      escribir(CLAVE_CONFIG, config);
      escribir(CLAVE_PROFORMAS, proformas);
      renderLista();
      aviso(n ? `${n} proforma(s) nuevas o actualizadas desde Drive.` : 'Todo está al día.');
    } catch (e) {
      aviso(`No se pudo leer Drive: ${e.message}`);
    }
  }

  function pintarHoja() {
    const h = $('#hoja');
    if (h && estado.actual) h.innerHTML = htmlHoja(estado.actual);
  }

  function descargarPDF() {
    const p = estado.actual;
    if (!p) return;
    guardarActual();
    pintarHoja();
    const titulo = document.title;
    document.title = nombreArchivo(p);
    setTimeout(() => {
      window.print();
      setTimeout(() => (document.title = titulo), 1000);
      subirADrive(p);
    }, 50);
  }

  // ------------------------------------------------------------------------ vistas

  function render() {
    detenerDictado();
    document.querySelectorAll('.nav-btn[data-vista]').forEach((b) => b.classList.toggle('activo', b.dataset.vista === estado.vista));
    if (estado.vista === 'editor') renderEditor();
    else if (estado.vista === 'config') renderConfig();
    else renderLista();
    window.scrollTo(0, 0);
  }

  function resumenTotal(p) {
    const t = totales(p);
    return esOpciones(p) ? t.porGrupo.map(dinero).join(' / ') : dinero(t.general);
  }

  function renderLista() {
    const f = estado.filtro.toLowerCase();
    const lista = proformas
      .filter((p) => !f || [p.cliente, p.atencion, p.titulo, numeroTxt(p.numero)].join(' ').toLowerCase().includes(f))
      .sort((a, b) => (b.numero || 0) - (a.numero || 0));
    app.innerHTML = `
      <section class="lista">
        <div class="lista-cab">
          <input type="search" id="buscar" placeholder="Buscar por cliente, número…" value="${esc(estado.filtro)}">
        </div>
        ${
          proformas.length === 0
            ? `<div class="vacio">
                <p>Todavía no hay proformas.</p>
                <button class="btn principal grande" data-accion="nueva">🎤 Crear la primera proforma</button>
              </div>`
            : `<div class="tarjetas">${lista
                .map(
                  (p) => `
              <article class="tarjeta">
                <div class="t-cab"><span class="t-num">N.º ${numeroTxt(p.numero)}</span><span class="t-fecha">${esc(fechaLarga(p.fecha))}</span></div>
                <h3>Proforma de ${esc(p.titulo)}</h3>
                <p class="t-cliente">${esc([p.cliente, p.atencion].filter(Boolean).join(' · ') || 'Sin cliente')}</p>
                <p class="t-total">${resumenTotal(p)}</p>
                <div class="t-acciones">
                  <button class="btn principal" data-accion="abrir" data-id="${p.id}">Abrir</button>
                  <button class="btn" data-accion="duplicar" data-id="${p.id}">Duplicar</button>
                  <button class="btn peligro" data-accion="eliminar" data-id="${p.id}">Eliminar</button>
                </div>
              </article>`
                )
                .join('')}</div>`
        }
        <div class="respaldo">
          ${
            config.driveUrl
              ? '<p>Conectado a Google Drive: cada proforma se sube al guardar o al descargar el PDF.</p><button class="btn principal" data-accion="traer-drive">⟳ Traer proformas de Drive</button>'
              : '<p>Las proformas se guardan en este navegador. Conecte Google Drive en Ajustes, o haga un respaldo de vez en cuando.</p>'
          }
          <button class="btn" data-accion="exportar">⬇ Descargar respaldo</button>
          <label class="btn">⬆ Cargar respaldo<input type="file" id="importar" accept="application/json,.json" hidden></label>
        </div>
      </section>`;
  }

  function opcionesTipo(sel) {
    return P.TIPOS.map((t) => `<option ${t === sel ? 'selected' : ''}>${esc(t)}</option>`).join('');
  }

  function htmlLinea(l, gi, li) {
    const fijo = l.precio === null || l.precio === undefined;
    return `
      <div class="linea" data-g="${gi}" data-l="${li}">
        <label class="c-area"><span>Área</span><input data-campo="area" value="${esc(l.area)}" placeholder="Cocina, baños…"></label>
        <label class="c-cant"><span>Cantidad</span><input data-campo="cantidad" inputmode="decimal" value="${l.cantidad ?? ''}" placeholder="0.00"></label>
        <label class="c-uni"><span>Unidad</span><select data-campo="unidad">
          <option value="ml" ${l.unidad === 'ml' ? 'selected' : ''}>ml</option>
          <option value="m2" ${l.unidad === 'm2' ? 'selected' : ''}>m²</option>
          <option value="u" ${l.unidad === 'u' ? 'selected' : ''}>unidad</option>
        </select></label>
        <label class="c-precio"><span>Precio</span><input data-campo="precio" inputmode="decimal" value="${l.precio ?? ''}" placeholder="$"></label>
        <label class="c-sub"><span>Subtotal</span><input data-campo="subtotal" inputmode="decimal" value="${fijo ? l.subtotal ?? '' : subtotalLinea(l).toFixed(2)}" ${fijo ? '' : 'readonly'} title="Se calcula solo. Deje el precio vacío para escribir un valor global."></label>
        <button class="btn-x" data-accion="quitar-linea" title="Quitar línea" aria-label="Quitar línea">×</button>
      </div>`;
  }

  function htmlGrupos(p) {
    const t = totales(p);
    const varios = p.grupos.length > 1;
    return `
      ${
        varios
          ? `<div class="modo">
              <label><input type="radio" name="modo" value="opciones" ${p.modo === 'opciones' ? 'checked' : ''}><span>Son <b>alternativas</b>: el cliente elige una (cada una con su total)</span></label>
              <label><input type="radio" name="modo" value="suma" ${p.modo !== 'opciones' ? 'checked' : ''}><span>Se <b>suman</b>: proyecto mixto / híbrido (un solo total)</span></label>
            </div>`
          : ''
      }
      ${p.grupos
        .map(
          (g, gi) => `
        <div class="grupo" data-g="${gi}">
          <div class="grupo-cab">
            <input class="grupo-nombre" data-campo-grupo="nombre" data-g="${gi}" value="${esc(g.nombre)}" placeholder="${varios ? 'Material de esta opción, p. ej. Cuarzo negro' : 'Material (opcional)'}">
            ${varios ? `<button class="btn-x" data-accion="quitar-grupo" data-g="${gi}" title="Quitar">×</button>` : ''}
          </div>
          ${g.lineas.map((l, li) => htmlLinea(l, gi, li)).join('')}
          <div class="grupo-pie">
            <button class="btn" data-accion="agregar-linea" data-g="${gi}">+ Línea</button>
            <span class="grupo-total">${varios ? 'Total: ' : ''}<b id="total-g-${gi}">${varios ? dinero(t.porGrupo[gi]) : ''}</b></span>
          </div>
        </div>`
        )
        .join('')}
      <button class="btn" data-accion="agregar-grupo">+ Agregar otro material u opción</button>
      <p class="total-general" id="total-general">${esOpciones(p) ? 'Totales: ' + t.porGrupo.map(dinero).join(' / ') : 'Total: ' + dinero(t.general)}</p>`;
  }

  function htmlAdvertencias(p) {
    if (!p.advertencias || !p.advertencias.length) return '';
    return `<div class="advertencias"><b>Revise:</b><ul>${p.advertencias.map((a) => `<li>${esc(a)}</li>`).join('')}</ul>
      <button class="btn mini" data-accion="ocultar-adv">Entendido</button></div>`;
  }

  function renderEditor() {
    const p = estado.actual;
    const voz = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    app.innerHTML = `
      <section class="editor">
        <div class="col-form">
          <div class="card dictado">
            <h2>1. Dicte la proforma</h2>
            <textarea id="dictado" rows="6" placeholder="Toque el micrófono y diga, por ejemplo:&#10;Proforma de cuarzo, atención señora Ana López, descripción fabricación e instalación de mesones de cuarzo blanco…&#10;Cocina 3 metros por 120&#10;Baños 2 metros por 100">${esc(p.dictado)}</textarea>
            <p id="interino" class="interino"></p>
            <div class="fila-botones">
              <button class="btn mic ${voz ? '' : 'deshabilitado'}" id="btn-mic" data-accion="mic">🎤 Dictar</button>
              <button class="btn principal" data-accion="interpretar">✨ Crear proforma con el dictado</button>
            </div>
            ${voz ? '' : '<p class="ayuda">Este navegador no permite dictar aquí. Use Google Chrome, o el micrófono del teclado del celular dentro del cuadro de texto.</p>'}
            <details class="ayuda">
              <summary>¿Cómo dictar?</summary>
              <ul>
                <li>Diga <b>"proforma de …"</b>, <b>"cliente …"</b> (si es empresa), <b>"atención …"</b> y <b>"descripción …"</b>.</li>
                <li>Luego cada área con su medida: <b>"cocina 3 punto 20 metros por 120"</b>. Para revestimientos diga <b>"metros cuadrados"</b>.</li>
                <li>Haga una pausa entre áreas. Si se mezclan, diga <b>"nueva línea"</b>.</li>
                <li>Para dar alternativas diga <b>"opción cuarzo negro"</b> … y después <b>"opción piedra sinterizada"</b> …</li>
                <li>Opcional: <b>"tiempo de entrega 10 días"</b>, <b>"forma de pago 60%"</b>.</li>
                <li>No hace falta decir los totales: se calculan solos.</li>
              </ul>
            </details>
          </div>

          ${htmlAdvertencias(p)}

          <div class="card">
            <h2>2. Datos</h2>
            <div class="campos">
              <label><span>Tipo de proforma</span><select data-campo-p="tipo">${opcionesTipo(p.tipo)}</select></label>
              <label><span>Proforma de…</span><input data-campo-p="titulo" value="${esc(p.titulo)}" placeholder="mesones de granito"></label>
              <label><span>Cliente (empresa o conjunto, opcional)</span><input data-campo-p="cliente" value="${esc(p.cliente)}"></label>
              <label><span>Atención</span><input data-campo-p="atencion" value="${esc(p.atencion)}" placeholder="Arq. Nombre Apellido"></label>
              <label><span>Fecha</span><input type="date" data-campo-p="fecha" value="${esc(p.fecha)}"></label>
              <label class="ancho"><span>Descripción</span><textarea data-campo-p="descripcion" rows="3" placeholder="Fabricación e instalación de…">${esc(p.descripcion)}</textarea></label>
              <label class="ancho"><span>Incluye</span><input data-campo-p="incluye" value="${esc(p.incluye)}"></label>
            </div>
          </div>

          <div class="card">
            <h2>3. Medidas y precios</h2>
            <div id="grupos">${htmlGrupos(p)}</div>
          </div>

          <div class="card">
            <h2>4. Condiciones</h2>
            <div class="campos">
              <label><span>Tiempo de entrega</span><input data-campo-p="tiempoEntrega" value="${esc(p.tiempoEntrega)}"></label>
              <label><span>Anticipo al inicio de obra (%)</span><input data-campo-p="anticipo" inputmode="numeric" value="${esc(p.anticipo)}"></label>
            </div>
          </div>
        </div>

        <div class="col-vista">
          <div class="vista-cab no-print"><h2>Vista previa</h2><span id="estado-guardado" class="estado"></span></div>
          <div class="hoja-marco"><div id="hoja" class="hoja"></div></div>
        </div>

        <div class="acciones-fijas no-print">
          <button class="btn" data-accion="ver-hoja">👁 Ver</button>
          <button class="btn" data-accion="guardar">💾 Guardar</button>
          <button class="btn principal" data-accion="pdf">📄 Descargar PDF</button>
        </div>
      </section>`;
    pintarHoja();
  }

  function renderConfig() {
    const c = config;
    const campo = (k, etiqueta, extra = '') => `<label><span>${etiqueta}</span><input data-config="${k}" value="${esc(c[k])}" ${extra}></label>`;
    app.innerHTML = `
      <section class="config">
        <div class="card">
          <h2>Datos de la empresa</h2>
          <div class="campos">
            ${campo('empresa', 'Nombre (logo)')}
            ${campo('servicios', 'Servicios (separados por coma)')}
            ${campo('direccion', 'Dirección')}
            ${campo('telefonos', 'Teléfonos')}
            ${campo('email', 'E-mail')}
            ${campo('ruc', 'RUC')}
            ${campo('contratista', 'Contratista que firma')}
          </div>
        </div>
        <div class="card">
          <h2>Valores por defecto</h2>
          <div class="campos">
            ${campo('entrega', 'Tiempo de entrega')}
            ${campo('anticipo', 'Anticipo (%)', 'inputmode="numeric"')}
            ${campo('incluye', 'Incluye')}
            ${campo('siguiente', 'Número de la próxima proforma', 'inputmode="numeric"')}
            <label class="ancho"><span>Nota</span><textarea data-config="nota" rows="3">${esc(c.nota)}</textarea></label>
          </div>
        </div>
        <div class="card">
          <h2>Firma y logo</h2>
          <p class="ayuda">Suba una foto de la firma sobre papel blanco. Se guarda solo en este navegador.</p>
          <div class="imagenes">
            <div><span>Firma</span>${c.firma ? `<img src="${esc(c.firma)}" alt="Firma">` : '<em>Sin firma</em>'}
              <label class="btn">Subir firma<input type="file" accept="image/*" data-imagen="firma" hidden></label>
              ${c.firma ? '<button class="btn peligro" data-accion="quitar-imagen" data-k="firma">Quitar</button>' : ''}</div>
            <div><span>Logo</span>${c.logo ? `<img src="${esc(c.logo)}" alt="Logo">` : '<em>Logo dibujado (óvalo gris)</em>'}
              <label class="btn">Subir logo<input type="file" accept="image/*" data-imagen="logo" hidden></label>
              ${c.logo ? '<button class="btn peligro" data-accion="quitar-imagen" data-k="logo">Quitar</button>' : ''}</div>
          </div>
        </div>
        <div class="card">
          <h2>Google Drive</h2>
          <p class="ayuda">Para guardar las proformas (datos y PDF) en la carpeta de Drive, instale una vez el script <b>drive/Codigo.gs</b> del proyecto (ver README) y pegue aquí su URL y la clave.</p>
          <div class="campos">
            <label class="ancho"><span>URL del script (termina en /exec)</span><input data-config="driveUrl" value="${esc(c.driveUrl)}" placeholder="https://script.google.com/macros/s/…/exec" inputmode="url"></label>
            <label class="ancho"><span>Clave</span><input data-config="driveClave" type="password" value="${esc(c.driveClave)}" autocomplete="off"></label>
          </div>
          ${c.driveUrl ? '<p><button class="btn" data-accion="probar-drive">Probar conexión</button></p>' : ''}
        </div>
        <button class="btn principal grande" data-accion="guardar-config">Guardar ajustes</button>
      </section>`;
  }

  // ------------------------------------------------------------------------ dictado

  let rec = null;
  let dictando = false;

  function iniciarDictado() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      aviso('Este navegador no permite dictar. Use Google Chrome o el micrófono del teclado.');
      return;
    }
    rec = new SR();
    rec.lang = 'es-EC';
    rec.continuous = true;
    rec.interimResults = true;
    rec.onresult = (e) => {
      let interino = '';
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) agregarDictado(res[0].transcript);
        else interino += res[0].transcript;
      }
      const el = $('#interino');
      if (el) el.textContent = interino;
    };
    rec.onerror = (e) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        dictando = false;
        aviso('Permita el uso del micrófono para dictar.');
      }
    };
    rec.onend = () => {
      if (dictando) {
        try {
          rec.start();
        } catch {
          dictando = false;
        }
      }
      botonMic();
    };
    try {
      rec.start();
      dictando = true;
    } catch {
      dictando = false;
    }
    botonMic();
  }

  function detenerDictado() {
    dictando = false;
    if (rec) {
      try {
        rec.stop();
      } catch {}
    }
    rec = null;
    botonMic();
  }

  function botonMic() {
    const b = $('#btn-mic');
    if (!b) return;
    b.classList.toggle('grabando', dictando);
    b.textContent = dictando ? '⏹ Detener' : '🎤 Dictar';
    const el = $('#interino');
    if (el && !dictando) el.textContent = '';
  }

  function agregarDictado(texto) {
    texto = texto.trim();
    if (!texto || !estado.actual) return;
    const ta = $('#dictado');
    const actual = ta ? ta.value : estado.actual.dictado;
    const nuevo = actual && !actual.endsWith('\n') ? actual + '\n' + texto : actual + texto;
    estado.actual.dictado = nuevo;
    if (ta) {
      ta.value = nuevo;
      ta.scrollTop = ta.scrollHeight;
    }
    guardarPronto();
  }

  function interpretarDictado() {
    const p = estado.actual;
    detenerDictado();
    p.dictado = $('#dictado').value;
    if (!p.dictado.trim()) {
      aviso('Primero dicte o escriba la proforma.');
      return;
    }
    const r = P.interpretar(p.dictado);
    const yaTiene = p.grupos.some((g) => g.lineas.some((l) => l.cantidad !== null || l.area));
    if (yaTiene && !confirm('Se reemplazarán los datos y medidas actuales con lo dictado. ¿Continuar?')) return;
    Object.assign(p, {
      titulo: r.titulo || p.titulo,
      tituloAuto: !r.titulo,
      tipo: r.tipo,
      cliente: r.cliente || p.cliente,
      atencion: r.atencion || p.atencion,
      descripcion: r.descripcion || p.descripcion,
      modo: r.modo,
      grupos: r.grupos.length ? r.grupos : p.grupos,
      tiempoEntrega: r.tiempoEntrega || p.tiempoEntrega,
      anticipo: r.anticipo ?? p.anticipo,
      advertencias: r.advertencias,
    });
    guardarActual();
    renderEditor();
    aviso('Proforma creada. Revise los datos y descargue el PDF.');
  }

  // ------------------------------------------------------------------------ eventos

  function abrir(p) {
    estado.actual = p;
    estado.vista = 'editor';
    render();
  }

  function refrescarTotales() {
    const p = estado.actual;
    const t = totales(p);
    t.porGrupo.forEach((v, gi) => {
      const el = $('#total-g-' + gi);
      if (el && p.grupos.length > 1) el.textContent = dinero(v);
    });
    const tg = $('#total-general');
    if (tg) tg.textContent = esOpciones(p) ? 'Totales: ' + t.porGrupo.map(dinero).join(' / ') : 'Total: ' + dinero(t.general);
  }

  function cambio() {
    const e = $('#estado-guardado');
    if (e) e.textContent = 'Guardando…';
    pintarHoja();
    guardarPronto();
  }

  app.addEventListener('input', (e) => {
    const el = e.target;
    const p = estado.actual;

    if (el.id === 'buscar') {
      estado.filtro = el.value;
      const pos = el.selectionStart;
      renderLista();
      const b = $('#buscar');
      b.focus();
      b.setSelectionRange(pos, pos);
      return;
    }
    if (el.dataset.config !== undefined) return; // se guarda con el botón
    if (!p) return;

    if (el.id === 'dictado') {
      p.dictado = el.value;
      guardarPronto();
      return;
    }
    if (el.dataset.campoP) {
      const k = el.dataset.campoP;
      if (k === 'anticipo') p.anticipo = Math.min(100, Math.max(0, num(el.value) ?? 0));
      else p[k] = el.value;
      if (k === 'titulo') p.tituloAuto = false;
      if (k === 'tipo' && p.tituloAuto !== false) {
        p.titulo = P.tituloPorTipo(p.tipo);
        const ti = $('[data-campo-p="titulo"]');
        if (ti) ti.value = p.titulo;
      }
      cambio();
      return;
    }
    if (el.dataset.campoGrupo) {
      p.grupos[+el.dataset.g].nombre = el.value;
      cambio();
      return;
    }
    const fila = el.closest('.linea');
    if (fila && el.dataset.campo) {
      const l = p.grupos[+fila.dataset.g].lineas[+fila.dataset.l];
      const k = el.dataset.campo;
      if (k === 'area' || k === 'unidad') l[k] = el.value;
      else l[k] = num(el.value);
      if (k === 'precio' || k === 'cantidad') {
        const sub = fila.querySelector('[data-campo="subtotal"]');
        const fijo = l.precio === null;
        sub.readOnly = !fijo;
        if (!fijo) sub.value = subtotalLinea(l).toFixed(2);
      }
      refrescarTotales();
      cambio();
    }
  });

  app.addEventListener('change', (e) => {
    const el = e.target;
    const p = estado.actual;
    if (el.name === 'modo' && p) {
      p.modo = el.value;
      $('#grupos').innerHTML = htmlGrupos(p);
      cambio();
    } else if (el.dataset.campo === 'unidad' || el.dataset.campoP === 'tipo') {
      el.dispatchEvent(new Event('input', { bubbles: true }));
    } else if (el.id === 'importar' && el.files[0]) {
      importar(el.files[0]);
    } else if (el.dataset.imagen && el.files[0]) {
      cargarImagen(el.files[0], el.dataset.imagen);
    }
  });

  app.addEventListener('click', (e) => {
    const b = e.target.closest('[data-accion]');
    if (!b) return;
    const p = estado.actual;
    const accion = b.dataset.accion;
    const gi = b.dataset.g !== undefined ? +b.dataset.g : null;

    switch (accion) {
      case 'nueva':
        abrir(proformaNueva());
        break;
      case 'abrir':
        abrir(proformas.find((x) => x.id === b.dataset.id));
        break;
      case 'duplicar': {
        const o = proformas.find((x) => x.id === b.dataset.id);
        const c = JSON.parse(JSON.stringify(o));
        Object.assign(c, { id: nuevoId(), numero: null, creada: new Date().toISOString(), fecha: hoyISO(), advertencias: [] });
        estado.actual = c;
        guardarActual();
        abrir(c);
        aviso(`Copia creada como N.º ${numeroTxt(c.numero)}.`);
        break;
      }
      case 'eliminar': {
        const o = proformas.find((x) => x.id === b.dataset.id);
        const enDrive = config.driveUrl ? ' También se enviará a la papelera de Google Drive.' : '';
        if (confirm(`¿Eliminar la proforma N.º ${numeroTxt(o.numero)}?${enDrive}`)) {
          proformas = proformas.filter((x) => x.id !== o.id);
          escribir(CLAVE_PROFORMAS, proformas);
          renderLista();
          if (config.driveUrl) {
            llamarDrive({ accion: 'eliminar', id: o.id, prefijo: `Proforma_${numeroTxt(o.numero)}_` }).catch((e) => aviso(`No se pudo borrar en Drive: ${e.message}`));
          }
        }
        break;
      }
      case 'exportar':
        exportar();
        break;
      case 'mic':
        dictando ? detenerDictado() : iniciarDictado();
        break;
      case 'interpretar':
        interpretarDictado();
        break;
      case 'agregar-linea':
        p.grupos[gi].lineas.push(lineaNueva());
        $('#grupos').innerHTML = htmlGrupos(p);
        cambio();
        break;
      case 'quitar-linea': {
        const fila = b.closest('.linea');
        const g = p.grupos[+fila.dataset.g];
        g.lineas.splice(+fila.dataset.l, 1);
        if (!g.lineas.length) g.lineas.push(lineaNueva());
        $('#grupos').innerHTML = htmlGrupos(p);
        cambio();
        break;
      }
      case 'agregar-grupo':
        p.grupos.push({ nombre: '', lineas: [lineaNueva()] });
        if (p.grupos.length === 2) p.modo = 'opciones';
        $('#grupos').innerHTML = htmlGrupos(p);
        cambio();
        break;
      case 'quitar-grupo':
        if (confirm('¿Quitar este material u opción con todas sus líneas?')) {
          p.grupos.splice(gi, 1);
          $('#grupos').innerHTML = htmlGrupos(p);
          cambio();
        }
        break;
      case 'ocultar-adv':
        p.advertencias = [];
        b.closest('.advertencias').remove();
        guardarPronto();
        break;
      case 'guardar':
        guardarActual();
        aviso(`Proforma N.º ${numeroTxt(p.numero)} guardada.`);
        subirADrive(p);
        break;
      case 'traer-drive':
        traerDeDrive();
        break;
      case 'probar-drive':
        guardarConfig();
        llamarDrive({ accion: 'probar' })
          .then((j) => aviso(`Conectado a la carpeta "${j.carpeta}" ✓`))
          .catch((e) => aviso(`No se pudo conectar: ${e.message}`));
        break;
      case 'ver-hoja':
        $('.col-vista').scrollIntoView({ behavior: 'smooth' });
        break;
      case 'pdf':
        descargarPDF();
        break;
      case 'guardar-config':
        guardarConfig();
        break;
      case 'quitar-imagen':
        config[b.dataset.k] = '';
        escribir(CLAVE_CONFIG, config);
        renderConfig();
        break;
    }
  });

  document.querySelector('header nav').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (estado.vista === 'editor') guardarActual();
    if (b.id === 'btn-nueva') {
      abrir(proformaNueva());
      return;
    }
    estado.vista = b.dataset.vista;
    estado.actual = null;
    render();
  });

  window.addEventListener('beforeunload', () => {
    if (estado.vista === 'editor') guardarActual();
  });

  function guardarConfig() {
    document.querySelectorAll('[data-config]').forEach((el) => {
      const k = el.dataset.config;
      config[k] = k === 'anticipo' || k === 'siguiente' ? Math.max(0, Math.round(num(el.value) ?? CONFIG_INICIAL[k])) : el.value;
    });
    config.anticipo = Math.min(100, config.anticipo);
    config.siguiente = Math.max(1, config.siguiente);
    if (escribir(CLAVE_CONFIG, config)) aviso('Ajustes guardados.');
  }

  function cargarImagen(archivo, clave) {
    const lector = new FileReader();
    lector.onload = () => {
      const img = new Image();
      img.onload = () => {
        const max = 600;
        const esc = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement('canvas');
        c.width = Math.round(img.width * esc);
        c.height = Math.round(img.height * esc);
        const ctx = c.getContext('2d');
        ctx.drawImage(img, 0, 0, c.width, c.height);
        config[clave] = c.toDataURL('image/png');
        if (escribir(CLAVE_CONFIG, config)) aviso('Imagen guardada.');
        renderConfig();
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  }

  function exportar() {
    const datos = { app: 'proformas-gv-marmol', version: 1, exportado: new Date().toISOString(), config, proformas };
    const blob = new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `respaldo_proformas_${hoyISO()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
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
        const maxNum = Math.max(0, ...proformas.map((p) => p.numero || 0));
        if (d.config && confirm('¿Cargar también los ajustes (datos de empresa, firma) del respaldo?')) config = Object.assign({}, CONFIG_INICIAL, d.config);
        config.siguiente = Math.max(config.siguiente || 1, maxNum + 1);
        escribir(CLAVE_PROFORMAS, proformas);
        escribir(CLAVE_CONFIG, config);
        aviso(`${nuevas.length} proforma(s) cargadas.`);
        renderLista();
      } catch {
        aviso('El archivo no es un respaldo válido.');
      }
    };
    lector.readAsText(archivo);
  }

  render();
})();
