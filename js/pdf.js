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
  const UNI = { ml: 'ml', m2: 'm²', u: 'u' };

  function fechaLarga(iso) {
    const [a, m, d] = String(iso).split('-').map(Number);
    return `${String(d).padStart(2, '0')} de ${MESES[m - 1]} de ${a}`;
  }
  function subtotal(l) {
    if (l.precio !== null && l.precio !== undefined && l.cantidad !== null && l.cantidad !== undefined) return r2(l.cantidad * l.precio);
    return l.subtotal || 0;
  }

  function generar(p, cfg, imgs = {}) {
    const d = crearDocumento();
    const L = 54;
    const R = 558;
    const ANCHO = R - L;
    let y;

    // Encabezado
    if (imgs.logo) {
      const esc = Math.min(160 / imgs.logo.w, 80 / imgs.logo.h);
      d.imagen(imgs.logo, L, 34, imgs.logo.w * esc, imgs.logo.h * esc);
    } else {
      const partes = String(cfg.empresa || 'GV MÁRMOL').split(' ');
      d.elipse(L + 78 + 3, 76 + 4, 74, 38, { relleno: [0.78, 0.8, 0.82] });
      d.elipse(L + 78, 76, 74, 38, { relleno: AZUL });
      d.texto(L + 78, 74, partes[0], { size: 24, bold: true, color: BLANCO, alinear: 'centro' });
      d.texto(L + 78, 95, partes.slice(1).join(' '), { size: 14, bold: true, color: BLANCO, alinear: 'centro' });
    }
    const servicios = String(cfg.servicios || '').split(',').map((s) => s.trim()).filter(Boolean);
    servicios.forEach((s, i) => {
      d.texto(430, 52 + i * 16, '•', { size: 11, color: AZUL });
      d.texto(442, 52 + i * 16, s, { size: 11 });
    });

    y = 140;
    let w = d.texto(L, y, 'Dir. : ', { size: 10, bold: true });
    d.texto(L + w, y, cfg.direccion, { size: 10 });
    w = d.texto(330, y, 'E-mail: ', { size: 10, bold: true });
    const we = d.texto(330 + w, y, cfg.email, { size: 10, color: AZUL_CLARO });
    d.linea(330 + w, y + 1.5, 330 + w + we, y + 1.5, { color: AZUL_CLARO, grosor: 0.6 });
    y += 15;
    w = d.texto(L, y, 'Telf. : ', { size: 10, bold: true });
    d.texto(L + w, y, cfg.telefonos, { size: 10 });
    w = d.texto(330, y, 'RUC: ', { size: 10, bold: true });
    d.texto(330 + w, y, cfg.ruc, { size: 10 });
    y += 9;
    d.linea(L, y, R, y, { color: AZUL, grosor: 1.2 });

    // Título
    y += 26;
    for (const l of partirLineas('PROFORMA DE ' + String(p.titulo || '').toUpperCase(), ANCHO, 13, true)) {
      d.texto(306, y, l, { size: 13, bold: true, alinear: 'centro' });
      y += 16;
    }

    // Datos
    y += 6;
    d.texto(R, y, 'Proforma N.º ' + (p.numero ? String(p.numero).padStart(4, '0') : '----'), { size: 10, bold: true, alinear: 'derecha' });
    const dato = (et, val) => {
      const ww = d.texto(L, y, et + ' ', { size: 10.5, bold: true });
      d.texto(L + ww, y, val, { size: 10.5 });
      y += 15;
    };
    if (p.cliente) dato('Cliente:', p.cliente);
    dato('Atención:', p.atencion || '');
    dato('Fecha:', fechaLarga(p.fecha));

    // Descripción
    const desc = String(p.descripcion || '').trim().replace(/\.?$/, p.descripcion ? '.' : '');
    const incluye = p.incluye && !/incluye/i.test(desc) ? ` Incluye: ${p.incluye}.` : '';
    if (desc || incluye) {
      y += 6;
      d.texto(L, y, 'Descripción:', { size: 10.5, bold: true });
      y += 14;
      for (const l of partirLineas(desc + incluye, ANCHO, 10.5)) {
        d.texto(L, y, l, { size: 10.5 });
        y += 13.5;
      }
    }

    // Tabla
    const opciones = p.grupos.length > 1 && p.modo === 'opciones';
    const unidades = new Set(p.grupos.flatMap((g) => g.lineas.map((l) => l.unidad)));
    const colPrecio = unidades.size === 1 && unidades.has('m2') ? 'Valor por m²' : unidades.size === 1 && unidades.has('ml') ? 'Valor por ml' : 'Valor unitario';
    const X = [L, L + 214, L + 306, L + 404, R];
    const pad = 5;
    y += 8;

    function encabezadoTabla() {
      d.rect(L, y, ANCHO, 19, { relleno: GRIS_CLARO, borde: GRIS });
      for (let i = 1; i < 4; i++) d.linea(X[i], y, X[i], y + 19, { color: GRIS });
      d.texto(L + pad, y + 13, 'Área', { size: 10, bold: true });
      d.texto(X[2] - pad, y + 13, 'Cantidad', { size: 10, bold: true, alinear: 'derecha' });
      d.texto(X[3] - pad, y + 13, colPrecio, { size: 10, bold: true, alinear: 'derecha' });
      d.texto(X[4] - pad, y + 13, 'Subtotal', { size: 10, bold: true, alinear: 'derecha' });
      y += 19;
    }
    function espacio(h) {
      if (y + h > 742) {
        d.pagina();
        y = 54;
        encabezadoTabla();
      }
    }
    encabezadoTabla();

    const totales = p.grupos.map((g) => r2(g.lineas.reduce((a, l) => a + subtotal(l), 0)));
    p.grupos.forEach((g, gi) => {
      if (p.grupos.length > 1 || g.nombre) {
        espacio(18);
        const et = opciones ? `Opción ${gi + 1}${g.nombre ? ': ' + g.nombre : ''}` : g.nombre || `Material ${gi + 1}`;
        d.rect(L, y, ANCHO, 18, { relleno: GRIS_FONDO, borde: GRIS });
        d.texto(L + pad, y + 12.5, et, { size: 10, bold: true, color: AZUL });
        y += 18;
      }
      g.lineas.forEach((l) => {
        if (!l.area && (l.cantidad === null || l.cantidad === undefined) && !subtotal(l)) return;
        const lineasArea = partirLineas(l.area || '', X[1] - X[0] - 2 * pad, 10);
        const h = Math.max(18, lineasArea.length * 12 + 6);
        espacio(h);
        d.rect(L, y, ANCHO, h, { borde: GRIS });
        for (let i = 1; i < 4; i++) d.linea(X[i], y, X[i], y + h, { color: GRIS });
        lineasArea.forEach((t, i) => d.texto(L + pad, y + 12.5 + i * 12, t, { size: 10 }));
        if (l.cantidad !== null && l.cantidad !== undefined) d.texto(X[2] - pad, y + 12.5, `${dec(l.cantidad)} ${UNI[l.unidad] || ''}`, { size: 10, alinear: 'derecha' });
        d.texto(X[3] - pad, y + 12.5, l.precio !== null && l.precio !== undefined ? dinero(l.precio) : '—', { size: 10, alinear: 'derecha' });
        d.texto(X[4] - pad, y + 12.5, dinero(subtotal(l)), { size: 10, alinear: 'derecha' });
        y += h;
      });
      if (opciones) {
        espacio(18);
        d.rect(L, y, ANCHO, 18, { borde: GRIS });
        d.linea(X[3], y, X[3], y + 18, { color: GRIS });
        d.texto(X[3] - pad, y + 12.5, `Total opción ${gi + 1}`, { size: 10, bold: true, alinear: 'derecha' });
        d.texto(X[4] - pad, y + 12.5, dinero(totales[gi]), { size: 10, bold: true, alinear: 'derecha' });
        y += 18;
      }
    });
    if (!opciones) {
      espacio(21);
      d.rect(L, y, ANCHO, 21, { relleno: GRIS_CLARO, borde: GRIS });
      d.linea(X[3], y, X[3], y + 21, { color: GRIS });
      d.texto(X[3] - pad, y + 14.5, 'TOTAL', { size: 11.5, bold: true, alinear: 'derecha' });
      d.texto(X[4] - pad, y + 14.5, dinero(r2(totales.reduce((a, b) => a + b, 0))), { size: 11.5, bold: true, alinear: 'derecha' });
      y += 21;
    }
    if (opciones) {
      y += 13;
      d.texto(L, y, 'Los valores corresponden a opciones alternativas; el cliente elige una.', { size: 9.5 });
    }

    // Nota
    y += 20;
    const nota = `${cfg.nota} Tiempo aproximado de entrega: ${p.tiempoEntrega || cfg.entrega}.`;
    const lineasNota = partirLineas('Nota: ' + nota, ANCHO, 9.5);
    if (y + lineasNota.length * 12 + 110 > 760) {
      d.pagina();
      y = 54;
    }
    lineasNota.forEach((t, i) => {
      if (i === 0) {
        const ww = d.texto(L, y, 'Nota:', { size: 9.5, bold: true });
        d.texto(L + ww + 2.5, y, t.slice(5).trim(), { size: 9.5 });
      } else d.texto(L, y, t, { size: 9.5 });
      y += 12;
    });

    // Pie: forma de pago y firma
    y += 22;
    const anticipo = Number(p.anticipo);
    d.texto(L, y, 'Forma de pago:', { size: 10.5, bold: true });
    d.texto(L, y + 16, `${anticipo}% Inicio de obra`, { size: 10.5 });
    d.texto(L, y + 31, `${100 - anticipo}% Contra entrega`, { size: 10.5 });

    const cx = R - 95;
    if (imgs.firma) {
      const esc = Math.min(160 / imgs.firma.w, 58 / imgs.firma.h);
      const fw = imgs.firma.w * esc;
      const fh = imgs.firma.h * esc;
      d.imagen(imgs.firma, cx - fw / 2, y + 2 + (58 - fh), fw, fh);
    }
    d.linea(cx - 85, y + 62, cx + 85, y + 62, { grosor: 0.8 });
    d.texto(cx, y + 76, cfg.contratista, { size: 10.5, bold: true, alinear: 'centro' });
    d.texto(cx, y + 90, 'Contratista', { size: 9.5, alinear: 'centro' });

    return d.salida();
  }

  return { generar, anchoTexto, partirLineas, AZUL, AZUL_CLARO };
});
