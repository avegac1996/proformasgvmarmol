/*
 * Generador de PDF de la proforma, sin librerías.
 * Usa las fuentes estándar Helvetica / Helvetica-Bold (WinAnsiEncoding: tildes y ñ)
 * e imágenes JPEG (firma y logo). Tamaño Carta (612 × 792 pt).
 *
 * window.ProformaPDF.generar(proforma, config, imagenes) -> Uint8Array
 *   imagenes = { firma: {data, w, h} | null, logo: {data, w, h} | null }
 *   (data = JPEG como cadena binaria)
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ProformaPDF = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // Colores tomados de las proformas originales de GV Mármol.
  const AZUL = [0x37 / 255, 0x5f / 255, 0x92 / 255]; // óvalo del logo
  const AZUL_CLARO = [0x4f / 255, 0x81 / 255, 0xbc / 255]; // e-mail
  const GRIS = [0.627, 0.627, 0.627]; // bordes de tabla
  const GRIS_CLARO = [0.89, 0.89, 0.89]; // relleno de encabezados
  const GRIS_FONDO = [0.95, 0.95, 0.95];
  const NEGRO = [0, 0, 0];
  const BLANCO = [1, 1, 1];

  // Anchos AFM de Helvetica (por 1000), caracteres 32..126.
  const W_REG = [278,278,355,556,556,889,667,191,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,278,278,584,584,584,556,1015,667,667,722,722,667,611,778,722,278,500,667,556,833,722,778,667,778,722,667,611,722,667,944,667,667,611,278,278,278,469,556,333,556,556,500,556,556,278,556,556,222,222,500,222,833,556,556,556,556,333,500,278,556,500,722,500,500,500,334,260,334,584];
  const W_BOLD = [278,333,474,556,556,889,722,238,333,333,389,584,278,333,278,278,556,556,556,556,556,556,556,556,556,556,333,333,584,584,584,611,975,722,722,722,722,667,611,778,722,278,556,722,611,833,722,778,667,778,722,667,611,722,667,944,667,667,611,333,278,333,584,556,333,556,611,556,611,556,333,611,611,278,278,556,278,889,611,611,611,611,389,556,333,611,556,778,556,556,500,389,280,389,584];
  const ESPECIALES = { '—': 1000, '–': 556, '•': 350, '²': 333, 'º': 365, 'ª': 370, '¿': 611, '¡': 333, '…': 1000, '“': 333, '”': 333, '’': 222, '‘': 222 };

  function anchoTexto(t, size, bold) {
    const tabla = bold ? W_BOLD : W_REG;
    let w = 0;
    for (const ch of String(t)) {
      if (ESPECIALES[ch]) {
        w += ESPECIALES[ch];
        continue;
      }
      let c = ch.charCodeAt(0);
      if (c < 32 || c > 126) {
        const base = ch.normalize('NFD').charAt(0);
        c = base.charCodeAt(0);
      }
      w += c >= 32 && c <= 126 ? tabla[c - 32] : 556;
    }
    return (w * size) / 1000;
  }

  function partirLineas(texto, ancho, size, bold) {
    const lineas = [];
    for (const parrafo of String(texto || '').split('\n')) {
      let actual = '';
      for (const palabra of parrafo.split(/\s+/).filter(Boolean)) {
        const prueba = actual ? actual + ' ' + palabra : palabra;
        if (anchoTexto(prueba, size, bold) <= ancho || !actual) actual = prueba;
        else {
          lineas.push(actual);
          actual = palabra;
        }
      }
      lineas.push(actual);
    }
    return lineas;
  }

  const WIN = { '€': 0x80, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97 };
  function cadenaPDF(t) {
    let s = '';
    for (const ch of String(t)) {
      let c = ch.charCodeAt(0);
      if (WIN[ch]) c = WIN[ch];
      else if (c > 255) c = 63; // '?'
      const x = String.fromCharCode(c);
      s += x === '(' || x === ')' || x === '\\' ? '\\' + x : x;
    }
    return '(' + s + ')';
  }

  const n = (v) => (Math.round(v * 100) / 100).toString();
  const col = (c) => c.map(n).join(' ');

  function crearDocumento() {
    const paginas = [];
    const imagenes = [];
    let ops;
    const Y = (y) => 792 - y;

    const doc = {
      pagina() {
        ops = [];
        paginas.push(ops);
      },
      texto(x, y, t, o = {}) {
        const size = o.size || 10;
        const bold = !!o.bold;
        let xx = x;
        if (o.alinear === 'derecha') xx = x - anchoTexto(t, size, bold);
        else if (o.alinear === 'centro') xx = x - anchoTexto(t, size, bold) / 2;
        ops.push(`BT /${bold ? 'F2' : 'F1'} ${n(size)} Tf ${col(o.color || NEGRO)} rg ${n(xx)} ${n(Y(y))} Td ${cadenaPDF(t)} Tj ET`);
        return anchoTexto(t, size, bold);
      },
      rect(x, y, w, h, o = {}) {
        let s = `${n(o.grosor || 0.6)} w ${n(x)} ${n(Y(y + h))} ${n(w)} ${n(h)} re`;
        if (o.relleno && o.borde) s = `${col(o.relleno)} rg ${col(o.borde)} RG ` + s + ' B';
        else if (o.relleno) s = `${col(o.relleno)} rg ` + s + ' f';
        else s = `${col(o.borde || NEGRO)} RG ` + s + ' S';
        ops.push(s);
      },
      linea(x1, y1, x2, y2, o = {}) {
        ops.push(`${col(o.color || NEGRO)} RG ${n(o.grosor || 0.6)} w ${n(x1)} ${n(Y(y1))} m ${n(x2)} ${n(Y(y2))} l S`);
      },
      elipse(cx, cy, rx, ry, o = {}) {
        const k = 0.5523;
        const X = cx;
        const C = Y(cy);
        ops.push(
          `${col(o.relleno || NEGRO)} rg ${n(X + rx)} ${n(C)} m ` +
            `${n(X + rx)} ${n(C + k * ry)} ${n(X + k * rx)} ${n(C + ry)} ${n(X)} ${n(C + ry)} c ` +
            `${n(X - k * rx)} ${n(C + ry)} ${n(X - rx)} ${n(C + k * ry)} ${n(X - rx)} ${n(C)} c ` +
            `${n(X - rx)} ${n(C - k * ry)} ${n(X - k * rx)} ${n(C - ry)} ${n(X)} ${n(C - ry)} c ` +
            `${n(X + k * rx)} ${n(C - ry)} ${n(X + rx)} ${n(C - k * ry)} ${n(X + rx)} ${n(C)} c f`
        );
      },
      imagen(img, x, y, w, h) {
        let i = imagenes.indexOf(img);
        if (i < 0) i = imagenes.push(img) - 1;
        ops.push(`q ${n(w)} 0 0 ${n(h)} ${n(x)} ${n(Y(y + h))} cm /Im${i} Do Q`);
      },
      // Para la vista previa en pantalla (js/vista.js dibuja estas mismas instrucciones).
      datos() {
        return { paginas, imagenes };
      },
      salida() {
        const objetos = [];
        const agregar = (s) => objetos.push(s) ; // devuelve número de objeto
        agregar('<< /Type /Catalog /Pages 2 0 R >>'); // 1
        agregar(null); // 2 Pages (se completa al final)
        agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'); // 3
        agregar('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'); // 4
        const idsImg = imagenes.map((im) =>
          agregar(
            `<< /Type /XObject /Subtype /Image /Width ${im.w} /Height ${im.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${im.data.length} >>\nstream\n${im.data}\nendstream`
          )
        );
        const recursos = `<< /Font << /F1 3 0 R /F2 4 0 R >> /XObject << ${idsImg.map((id, i) => `/Im${i} ${id} 0 R`).join(' ')} >> >>`;
        const kids = [];
        for (const p of paginas) {
          const contenido = p.join('\n');
          const idC = agregar(`<< /Length ${contenido.length} >>\nstream\n${contenido}\nendstream`);
          kids.push(agregar(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources ${recursos} /Contents ${idC} 0 R >>`));
        }
        objetos[1] = `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;

        let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
        const offsets = [];
        objetos.forEach((o, i) => {
          offsets.push(out.length);
          out += `${i + 1} 0 obj\n${o}\nendobj\n`;
        });
        const xref = out.length;
        out += `xref\n0 ${objetos.length + 1}\n0000000000 65535 f \n`;
        offsets.forEach((o) => (out += String(o).padStart(10, '0') + ' 00000 n \n'));
        out += `trailer\n<< /Size ${objetos.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
        const bytes = new Uint8Array(out.length);
        for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 0xff;
        return bytes;
      },
    };
    doc.pagina();
    return doc;
  }

  // ------------------------------------------------------------ proforma

  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const r2 = (v) => Math.round((v + Number.EPSILON) * 100) / 100;
  const dinero = (v) => '$ ' + (v || 0).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dec = (v) => Number(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const UNI = { ml: 'ml', m2: 'm²', u: 'u', fijo: '' };

  // Tonos de apoyo (derivados del azul y los grises de la proforma original).
  const TINTE = [0.925, 0.945, 0.972]; // azul muy claro: recuadros
  const CEBRA = [0.965, 0.965, 0.965]; // filas alternas
  const TEXTO = [0.12, 0.12, 0.12];
  const SUAVE = [0.38, 0.38, 0.38];

  function fechaLarga(iso) {
    const [a, m, d] = String(iso).split('-').map(Number);
    return `${String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`;
  }
  function subtotal(l) {
    if (l.precio !== null && l.precio !== undefined && l.cantidad !== null && l.cantidad !== undefined) return r2(l.cantidad * l.precio);
    return l.subtotal || 0;
  }
  const tienePrecio = (l) => l.precio !== null && l.precio !== undefined;

  /* Arma la proforma y devuelve el documento (con .salida() para los bytes y .datos() para la vista previa).
     Diseño: franja azul, logo + "PROFORMA N.º", datos de la empresa, recuadro del cliente,
     descripción, tabla con encabezado azul y filas alternas, total destacado, condiciones, firma y pie. */
  function construir(p, cfg, imgs = {}) {
    const d = crearDocumento();
    const L = 50;
    const R = 562;
    const W = R - L;
    const numero = p.numero ? String(p.numero).padStart(4, '0') : '----';
    const servicios = String(cfg.servicios || '').split(',').map((s) => s.trim()).filter(Boolean);

    function pie() {
      d.linea(L, 750, R, 750, { color: AZUL, grosor: 0.8 });
      const t = [cfg.empresa, cfg.direccion, cfg.telefonos ? 'Telf. ' + cfg.telefonos : '', cfg.email].filter(Boolean).join('   •   ');
      d.texto(306, 764, t, { size: 8, color: SUAVE, alinear: 'centro' });
    }
    function nuevaPagina() {
      pie();
      d.pagina();
      d.rect(0, 0, 612, 6, { relleno: AZUL });
      d.texto(L, 36, `Proforma N.º ${numero}  (continuación)`, { size: 10, bold: true, color: AZUL });
      return 56;
    }

    // ---- encabezado
    d.rect(0, 0, 612, 6, { relleno: AZUL });
    if (imgs.logo) {
      const e = Math.min(150 / imgs.logo.w, 78 / imgs.logo.h);
      d.imagen(imgs.logo, L, 26, imgs.logo.w * e, imgs.logo.h * e);
    } else {
      const partes = String(cfg.empresa || 'GV MÁRMOL').split(' ');
      d.elipse(L + 70 + 3, 64 + 4, 68, 35, { relleno: [0.8, 0.82, 0.85] });
      d.elipse(L + 70, 64, 68, 35, { relleno: AZUL });
      d.texto(L + 70, 63, partes[0], { size: 23, bold: true, color: BLANCO, alinear: 'centro' });
      d.texto(L + 70, 82, partes.slice(1).join(' '), { size: 13, bold: true, color: BLANCO, alinear: 'centro' });
    }
    d.texto(R, 52, 'PROFORMA', { size: 26, bold: true, color: AZUL, alinear: 'derecha' });
    d.texto(R, 74, 'N.º ' + numero, { size: 13, bold: true, color: TEXTO, alinear: 'derecha' });

    let y = 114;
    d.linea(L, y, R, y, { color: AZUL, grosor: 1.6 });
    y += 15;
    // Materiales (azul) y, debajo, los trabajos que hace; el RUC a la derecha.
    d.texto(R, y, 'RUC: ' + (cfg.ruc || ''), { size: 9.5, bold: true, color: TEXTO, alinear: 'derecha' });
    const anchoServ = W - 130;
    for (const t of partirLineas(servicios.join('  •  '), anchoServ, 9.5, true)) {
      d.texto(L, y, t, { size: 9.5, bold: true, color: AZUL });
      y += 12.5;
    }
    if (cfg.especialidades) {
      for (const t of partirLineas(cfg.especialidades, anchoServ, 8.5)) {
        d.texto(L, y, t, { size: 8.5, color: SUAVE });
        y += 11.5;
      }
    }
    y += 2;
    let w = d.texto(L, y, 'Dir.: ', { size: 9, bold: true, color: SUAVE });
    w += d.texto(L + w, y, (cfg.direccion || '') + '      ', { size: 9, color: SUAVE });
    w += d.texto(L + w, y, 'Telf.: ', { size: 9, bold: true, color: SUAVE });
    d.texto(L + w, y, cfg.telefonos || '', { size: 9, color: SUAVE });
    const we = anchoTexto(cfg.email || '', 9);
    d.texto(R, y, cfg.email || '', { size: 9, color: AZUL_CLARO, alinear: 'derecha' });
    d.linea(R - we, y + 1.5, R, y + 1.5, { color: AZUL_CLARO, grosor: 0.5 });

    // ---- título
    y += 30;
    // Como la original: el título siempre empieza con "PROFORMA DE"
    const titulo = String(p.titulo || '').trim().replace(/^proforma\s+(de\s+)?/i, '');
    for (const t of partirLineas(('PROFORMA DE ' + titulo).toUpperCase(), W, 14, true)) {
      d.texto(306, y, t, { size: 14, bold: true, color: TEXTO, alinear: 'centro' });
      y += 17;
    }

    // ---- recuadro del cliente
    y += 2;
    const altoCaja = p.cliente ? 54 : 42;
    d.rect(L, y, W, altoCaja, { relleno: TINTE });
    d.rect(L, y, 3.5, altoCaja, { relleno: AZUL });
    d.texto(L + 14, y + 15, 'ATENCIÓN', { size: 7.5, bold: true, color: AZUL });
    d.texto(L + 14, y + 31, p.atencion || '', { size: 12, bold: true, color: TEXTO });
    if (p.cliente) d.texto(L + 14, y + 46, p.cliente, { size: 10, color: SUAVE });
    // Fecha en que se genera / envía la proforma
    const xd = L + 330;
    d.texto(xd, y + 15, 'FECHA', { size: 7.5, bold: true, color: AZUL });
    d.texto(xd, y + 31, fechaLarga(p.fecha), { size: 11, bold: true, color: TEXTO });
    y += altoCaja + 24;

    // ---- descripción y, debajo, qué incluye
    const desc = String(p.descripcion || '').trim().replace(/\.?$/, p.descripcion ? '.' : '');
    if (desc || p.incluye) {
      d.texto(L, y, 'DESCRIPCIÓN DEL TRABAJO', { size: 8.5, bold: true, color: AZUL });
      y += 15;
      for (const t of partirLineas(desc, W, 10.5)) {
        d.texto(L, y, t, { size: 10.5, color: TEXTO });
        y += 14.5;
      }
      if (p.incluye) {
        y += 3;
        partirLineas('Incluye: ' + p.incluye + '.', W, 10.5).forEach((t, i) => {
          if (i === 0) {
            const wi = d.texto(L, y, 'Incluye:', { size: 10.5, bold: true, color: TEXTO });
            d.texto(L + wi + 3, y, t.slice(8).trim(), { size: 10.5, color: TEXTO });
          } else d.texto(L, y, t, { size: 10.5, color: TEXTO });
          y += 14.5;
        });
      }
      y += 8;
    }

    // ---- tabla
    const opciones = p.grupos.length > 1 && p.modo === 'opciones';
    const unidades = new Set(p.grupos.flatMap((g) => g.lineas.filter(tienePrecio).map((l) => l.unidad)));
    const colPrecio = unidades.size === 1 && unidades.has('m2') ? 'VALOR POR M²' : unidades.size === 1 && unidades.has('ml') ? 'VALOR POR ML' : 'P. UNITARIO';
    const X = [L, L + 258, L + 336, L + 432, R];
    const pad = 8;

    function encabezadoTabla() {
      d.rect(L, y, W, 22, { relleno: AZUL });
      const o = { size: 8.5, bold: true, color: BLANCO };
      d.texto(L + pad, y + 14.5, 'DETALLE', o);
      d.texto(X[2] - pad, y + 14.5, 'CANTIDAD', Object.assign({ alinear: 'derecha' }, o));
      d.texto(X[3] - pad, y + 14.5, colPrecio, Object.assign({ alinear: 'derecha' }, o));
      d.texto(X[4] - pad, y + 14.5, 'SUBTOTAL', Object.assign({ alinear: 'derecha' }, o));
      y += 22;
    }
    function espacio(h) {
      if (y + h > 735) {
        y = nuevaPagina();
        encabezadoTabla();
      }
    }
    encabezadoTabla();

    const totales = p.grupos.map((g) => r2(g.lineas.reduce((a, l) => a + subtotal(l), 0)));
    let fila = 0;
    p.grupos.forEach((g, gi) => {
      if (p.grupos.length > 1 || g.nombre) {
        espacio(22);
        const et = opciones ? `Opción ${gi + 1}${g.nombre ? ':  ' + g.nombre : ''}` : g.nombre || `Material ${gi + 1}`;
        d.rect(L, y, W, 22, { relleno: TINTE });
        d.texto(L + pad, y + 14.5, et, { size: 10, bold: true, color: AZUL });
        y += 22;
        fila = 0;
      }
      g.lineas.forEach((l) => {
        if (!l.area && (l.cantidad === null || l.cantidad === undefined) && !subtotal(l)) return;
        const lineasArea = partirLineas(l.area || '', X[1] - X[0] - 2 * pad, 10);
        const h = Math.max(22, lineasArea.length * 12.5 + 9.5);
        espacio(h);
        if (fila % 2 === 1) d.rect(L, y, W, h, { relleno: CEBRA });
        d.linea(L, y + h, R, y + h, { color: GRIS_CLARO, grosor: 0.7 });
        lineasArea.forEach((t, i) => d.texto(L + pad, y + 14.5 + i * 12.5, t, { size: 10, color: TEXTO }));
        const cant = l.cantidad !== null && l.cantidad !== undefined ? `${dec(l.cantidad)} ${UNI[l.unidad] || ''}`.trim() : 'Global';
        d.texto(X[2] - pad, y + 14.5, cant, { size: 10, color: TEXTO, alinear: 'derecha' });
        d.texto(X[3] - pad, y + 14.5, tienePrecio(l) ? dinero(l.precio) : '—', { size: 10, color: TEXTO, alinear: 'derecha' });
        d.texto(X[4] - pad, y + 14.5, dinero(subtotal(l)), { size: 10, bold: true, color: TEXTO, alinear: 'derecha' });
        y += h;
        fila++;
      });
      if (opciones) {
        espacio(24);
        d.linea(X[2], y, R, y, { color: AZUL, grosor: 0.9 });
        d.texto(X[3] - pad, y + 16, `Total opción ${gi + 1}`, { size: 10, bold: true, color: AZUL, alinear: 'derecha' });
        d.texto(X[4] - pad, y + 16, dinero(totales[gi]), { size: 11, bold: true, color: TEXTO, alinear: 'derecha' });
        y += 26;
      }
    });
    if (!opciones) {
      espacio(40);
      y += 10;
      d.rect(R - 220, y, 220, 30, { relleno: AZUL });
      d.texto(R - 208, y + 19.5, 'TOTAL', { size: 11, bold: true, color: BLANCO });
      d.texto(R - 10, y + 20, dinero(r2(totales.reduce((a, b) => a + b, 0))), { size: 14, bold: true, color: BLANCO, alinear: 'derecha' });
      y += 30;
    } else {
      y += 4;
      d.texto(L, y + 8, 'Los valores corresponden a opciones alternativas; el cliente elige una.', { size: 9, color: SUAVE });
      y += 10;
    }

    // ---- condiciones (izquierda) y firma (derecha)
    const anticipo = Number(p.anticipo);
    const anchoCond = 300;
    // Como en la proforma original: forma de pago, tiempo de entrega y nota van abajo.
    const items = [
      ['Forma de pago:', `${anticipo}% al inicio de obra y ${100 - anticipo}% contra entrega.`],
      ['Tiempo aproximado de entrega:', `${p.tiempoEntrega || cfg.entrega}.`],
    ];
    if (cfg.nota) items.push(['Nota:', cfg.nota]);
    const partidos = items.map(([et, t]) => partirLineas(et + ' ' + t, anchoCond - 14, 9.5));
    const altoCond = 18 + partidos.reduce((a, ls) => a + ls.length * 12.5 + 4, 0);
    const altoBloque = Math.max(altoCond, 112);
    if (y + 30 + altoBloque > 738) y = nuevaPagina();
    else y += 30;

    d.texto(L, y, 'CONDICIONES', { size: 8.5, bold: true, color: AZUL });
    let yc = y + 17;
    items.forEach(([et], i) => {
      d.texto(L, yc, '•', { size: 9.5, color: AZUL });
      partidos[i].forEach((t, j) => {
        if (j === 0 && t.startsWith(et)) {
          const we2 = d.texto(L + 11, yc, et, { size: 9.5, bold: true, color: TEXTO });
          d.texto(L + 11 + we2 + 2.6, yc, t.slice(et.length).trim(), { size: 9.5, color: TEXTO });
        } else d.texto(L + 11, yc, t, { size: 9.5, color: TEXTO });
        yc += 12.5;
      });
      yc += 4;
    });

    const cx = R - 88;
    if (imgs.firma) {
      const e = Math.min(165 / imgs.firma.w, 54 / imgs.firma.h);
      const fw = imgs.firma.w * e;
      const fh = imgs.firma.h * e;
      d.imagen(imgs.firma, cx - fw / 2, y + 8 + (54 - fh), fw, fh);
    }
    d.linea(cx - 84, y + 68, cx + 84, y + 68, { color: TEXTO, grosor: 0.8 });
    d.texto(cx, y + 82, cfg.contratista || '', { size: 10.5, bold: true, color: TEXTO, alinear: 'centro' });
    d.texto(cx, y + 95, 'Contratista', { size: 9, color: SUAVE, alinear: 'centro' });
    d.texto(cx, y + 107, cfg.empresa || '', { size: 8.5, bold: true, color: AZUL, alinear: 'centro' });

    pie();
    return d;
  }

  function generar(p, cfg, imgs) {
    return construir(p, cfg, imgs).salida();
  }

  return { generar, construir, anchoTexto, partirLineas, AZUL, AZUL_CLARO };
});
