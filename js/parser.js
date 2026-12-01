/*
 * Intérprete del dictado de proformas de GV Mármol.
 *
 * Recibe texto libre (dictado por voz o escrito como en WhatsApp) y devuelve
 * una proforma estructurada. Ejemplo de entrada:
 *
 *   Proforma de piedra sinterizada o cuarzo
 *   Atención Sra Ana
 *   Descripción fabricación e instalación de cuarzo en muebles de cocina
 *   Cocina y cascada
 *   10ml x120=1200
 *   Baños
 *   2ml x 120 = 240
 *   Total = 1440
 *
 * Los subtotales y totales dictados NO se usan: se recalculan y, si no
 * coinciden, se devuelve una advertencia.
 *
 * Funciona en el navegador (window.ProformaParser) y en Node (require).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.ProformaParser = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------------------------------------------------------------- vocabulario

  const AREAS = new Set([
    'cocina', 'cocineta', 'cascada', 'backsplash', 'pared', 'salpicadero', 'bano', 'recepcion',
    'gerencia', 'counter', 'cafeteria', 'isla', 'barra', 'bar', 'lavanderia', 'lavadero', 'meson',
    'sala', 'comedor', 'terraza', 'ascensor', 'grada', 'escalera', 'peldano', 'piso', 'oficina',
    'bbq', 'parrilla', 'chimenea', 'ducha', 'lavamanos', 'lavabo', 'vestidor', 'repisa', 'closet',
    'estudio', 'patio', 'fachada', 'hall', 'lobby', 'entrada', 'cuarto', 'dormitorio', 'tablero',
    'alfeizar', 'ventana', 'muro', 'zocalo', 'mueble', 'bodega', 'sauna', 'piscina', 'jacuzzi',
    'balcon', 'mesa', 'mostrador', 'cubierta', 'sobre', 'tope', 'banera', 'urinario', 'pasillo',
  ]);
  const QUALIFIERS = new Set([
    'mujeres', 'hombres', 'social', 'sociales', 'master', 'principal', 'visitas', 'servicio',
    'auxiliar', 'alta', 'baja', 'grande', 'pequeno', 'pequena', 'norte', 'sur', 'externa',
    'externas', 'interna', 'internas', 'uno', 'dos', 'tres', 'cuatro', '1', '2', '3', '4', '5',
  ]);
  const CONNECTORS = new Set(['y', 'e', 'de', 'del', 'la', 'el', 'las', 'los', 'con', 'en', 'para', 'o']);

  const MATERIAL_RE = /(piedra\s+sinterizad[ao]|sinterizad[ao]|cuarzo|granito|m[aá]rmol|porcelanato|grano\s+lavado|dekton|neolith|travertino|onix|ónix)/i;

  const TIPOS = [
    'Piedra sinterizada',
    'Cuarzo',
    'Granito',
    'Mármol',
    'Porcelanato',
    'Grano lavado',
    'Piedra sinterizada o cuarzo',
    'Mixto (varios materiales)',
    'Otro',
  ];

  // Errores frecuentes del reconocimiento de voz o de escritura rápida.
  const CORRECCIONES = [
    [/\bpierda\b/gi, 'piedra'],
    [/\bquarzo\b/gi, 'cuarzo'],
    [/\bsintetizad([ao])\b/gi, 'sinterizad$1'],
    [/\bsinterisad([ao])\b/gi, 'sinterizad$1'],
    [/\bpiedra\s+sinterizado\b/gi, 'piedra sinterizada'],
    [/\bback\s*splash\b/gi, 'backsplash'],
    [/\binstituciones\s+de\b/gi, 'instalación de'],
    [/\binstalaciones\s+de\b/gi, 'instalación de'],
    [/\bcaunter\b/gi, 'counter'],
    [/\bgranito\s+brasilero\b/gi, 'granito brasileño'],
  ];

  // ------------------------------------------------------------------- helpers

  function sinTildes(s) {
    return s.normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  function palabraBase(w) {
    let b = sinTildes(w.toLowerCase()).replace(/[^a-z0-9ñ]/g, '').replace(/ñ/g, 'n');
    return b;
  }

  function esArea(w) {
    const b = palabraBase(w);
    if (!b) return false;
    if (AREAS.has(b)) return true;
    if (b.endsWith('es') && AREAS.has(b.slice(0, -2))) return true;
    if (b.endsWith('s') && AREAS.has(b.slice(0, -1))) return true;
    return false;
  }

  function esCalificador(w) {
    return QUALIFIERS.has(palabraBase(w));
  }

  function esConector(w) {
    return CONNECTORS.has(palabraBase(w));
  }

  function redondear(n) {
    return Math.round((n + Number.EPSILON) * 100) / 100;
  }

  function capitalizar(s) {
    s = (s || '').trim();
    return s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  }

  function limpiarLinea(l) {
    return l.replace(/[ \t]+/g, ' ').trim().replace(/^[:\-–,.;=]+\s*|\s*[:\-–,.;=]+$/g, '').trim();
  }

  const MINUSCULAS_NOMBRE = new Set(['de', 'del', 'la', 'las', 'los', 'y', 'e']);
  function nombrePropio(s) {
    return s
      .split(/\s+/)
      .filter(Boolean)
      .map((w, i) => (i > 0 && MINUSCULAS_NOMBRE.has(w.toLowerCase()) ? w.toLowerCase() : capitalizar(w.toLowerCase())))
      .join(' ');
  }

  const TRATAMIENTOS = [
    [/^(señorita|srta\.?)\s+/i, 'Srta. '],
    [/^(señora|sra\.?)\s+/i, 'Sra. '],
    [/^(señor|sr\.?)\s+/i, 'Sr. '],
    [/^(arquitect[oa]|arq\.?)\s+/i, 'Arq. '],
    [/^(ingenier[oa]|ing\.?)\s+/i, 'Ing. '],
    [/^(doctora|dra\.?)\s+/i, 'Dra. '],
    [/^(doctor|dr\.?)\s+/i, 'Dr. '],
    [/^(licenciada|lcda\.?)\s+/i, 'Lcda. '],
    [/^(licenciado|lcdo\.?|lic\.?)\s+/i, 'Lcdo. '],
  ];

  function formatearAtencion(s) {
    s = limpiarLinea(s || '');
    if (!s) return '';
    for (const [re, rep] of TRATAMIENTOS) {
      if (re.test(s)) {
        return rep + nombrePropio(s.replace(re, ''));
      }
    }
    return nombrePropio(s);
  }

  // -------------------------------------------------------------- normalización

  function normalizar(texto) {
    let s = String(texto || '').replace(/\r/g, '');
    for (const [re, rep] of CORRECCIONES) s = s.replace(re, rep);

    // Saltos de línea hablados.
    s = s.replace(/\b(nueva\s+l[ií]nea|punto\s+y\s+aparte|siguiente\s+l[ií]nea)\b[.,]?/gi, '\n');

    // Decimales hablados o con coma: "4 punto 20", "4,20".
    s = s.replace(/(\d)\s*(?:punto|coma)\s*(\d)/gi, '$1.$2');
    s = s.replace(/(\d),(\d{3})(?!\d)/g, '$1$2');
    s = s.replace(/(\d),(\d{1,2})(?!\d)/g, '$1.$2');

    // Moneda hablada.
    s = s.replace(/\s*\b(?:d[oó]lares|d[oó]lar|usd)\b/gi, '');

    // Unidades.
    s = s.replace(/\bmetros?\s+cuadrados?\b/gi, 'm2');
    s = s.replace(/\bmetros?\s+lineales?\b/gi, 'ml');
    s = s.replace(/\bmetros?\b/gi, 'ml');
    s = s.replace(/(\d)\s*(?:m²|m\s?2|mts?\s?2|mt2)(?![0-9])/gi, '$1 m2');
    s = s.replace(/(\d)\s*(?:ml|mts?|mi|m\.\s?l\.?|m\s?l)(?![a-wyzáéíóúñ])/gi, '$1 ml');

    // Multiplicación: "por", "x", "×", "*".
    s = s.replace(/(\d|ml|m2)\s*(?:\bpor\b|[x×*])\s*(?=\$?\s*\d)/gi, '$1 x ');
    // Igualdad hablada.
    s = s.replace(/\s*\b(?:igual\s+a|igual)\b\s*(?=\$?\s*\d)/gi, ' = ');

    // Espacios.
    s = s
      .split('\n')
      .map((l) => l.replace(/[ \t]+/g, ' ').trim())
      .join('\n');
    return s;
  }

  // ------------------------------------------------------- área al final de texto

  /* Busca el nombre del área al final de una lista de palabras.
     "…muebles de cocina backsplash y baños cocina y cascada" -> "cocina y cascada". */
  function areaDesdePalabras(words) {
    let end = words.length - 1;
    while (end >= 0 && !esArea(words[end]) && !esCalificador(words[end])) end--;
    if (end < 0) return null;
    let start = end;
    for (;;) {
      if (start >= 1 && esCalificador(words[start]) && (esArea(words[start - 1]) || esCalificador(words[start - 1]))) {
        start--;
        continue;
      }
      if (start >= 2 && esConector(words[start - 1]) && esArea(words[start - 2])) {
        start -= 2;
        continue;
      }
      break;
    }
    if (!esArea(words[start])) return null;
    return { area: words.slice(start).join(' '), antes: words.slice(0, start).join(' ') };
  }

  /* Divide un tramo de texto (lo que va antes de una medida) en:
     - area: nombre del área de la medida
     - resto: líneas anteriores (descripción, encabezado de opción, ruido) */
  function separarArea(texto) {
    const lineas = texto.split('\n').map(limpiarLinea).filter(Boolean);
    if (!lineas.length) return { area: '', resto: [] };
    const ultima = lineas.pop();
    const words = ultima.split(' ');
    const r = areaDesdePalabras(words);
    if (r && r.antes && (words.length > 5 || MATERIAL_RE.test(r.antes))) {
      lineas.push(r.antes);
      return { area: r.area, resto: lineas };
    }
    return { area: ultima, resto: lineas };
  }

  function esEncabezadoMaterial(linea) {
    return MATERIAL_RE.test(linea) && linea.split(' ').length <= 5;
  }

  // ----------------------------------------------------------------- expresiones

  const NUM = '(\\d+(?:\\.\\d+)?)';
  // A: cantidad [unidad] x precio [= subtotal]   B: cantidad unidad = subtotal (precio global)
  // C: renglón "= valor" (precio fijo sin metros; se genera en prepararValoresFijos)
  const MEDIDA_RE = new RegExp(
    `${NUM}\\s*(ml|m2)?\\s*x\\s*\\$?\\s*${NUM}\\s*\\$?(?:\\s*=\\s*\\$?\\s*${NUM}\\s*\\$?)?` +
      `|${NUM}\\s*(ml|m2)\\s*=\\s*\\$?\\s*${NUM}\\s*\\$?` +
      `|^[ \\t]*=[ \\t]*\\$?[ \\t]*${NUM}[ \\t]*\\$?[ \\t]*$`,
    'gim'
  );

  /* Valores fijos (sin metros), como en:
       Instalación pared:        Arreglo mesón: 100      arreglo de mesón valor 100
       300 dólares
     Se reescriben como un renglón "= valor" para que MEDIDA_RE los tome. */
  function prepararValoresFijos(s) {
    // "lugar: 100" en la misma línea (el lugar no tiene números y no es "total")
    s = s.replace(/^([^\d\n]*[a-záéíóúñ][^\d\n]*?)[ \t]*[:=][ \t]*\$?[ \t]*(\d+(?:\.\d+)?)[ \t]*\$?[ \t]*$/gim, (m, a, n) =>
      /^\s*total\b/i.test(a) ? m : `${a}\n= ${n}`
    );
    // dictado: "… valor 100" / "… precio fijo 100"
    s = s.replace(/[ \t]*\b(?:valor|precio\s+fijo)\b(?:\s+(?:de|total))?[ \t]*:?[ \t]*\$?[ \t]*(\d+(?:\.\d+)?)(?![\d.]*\s*(?:x|ml|m2)\b)/gi, '\n= $1');
    // renglón que es solo un número
    s = s.replace(/^[ \t]*\$?[ \t]*(\d+(?:\.\d+)?)[ \t]*\$?[ \t]*$/gm, '= $1');
    return s;
  }
  const TOTAL_RE = /\btotal\b\s*:?\s*=?\s*\$?\s*(\d+(?:\.\d+)?)\s*\$?/gi;
  const OPCION_RE = /\bopci[oó]n\b(?:\s+(?:\d+|uno|dos|tres|cuatro))?\s*:?/gi;
  const ENTREGA_RE = /\btiempo\s+(?:aproximado\s+)?de\s+entrega\b\s*:?\s*(?:de\s+)?([^\n]*?)(?=\s*(?:\n|\bforma\s+de\s+pago\b|$))/i;
  const PAGO_RE = /\bforma\s+de\s+pago\b\s*:?\s*([^\n]*)/i;
  // (?![…]) en vez de \b: en JS \b no reconoce letras con tilde ("Atenció").
  const KW_RE = /\b(proforma\s+de|cliente|atenci[oó]n?|descripci[oó]n)(?![a-záéíóúñ0-9])\s*:?/gi;

  // ---------------------------------------------------------------------- parse

  function detectarTipo(texto, modo) {
    const t = sinTildes(texto.toLowerCase());
    const hay = {
      sinterizada: /sinterizad/.test(t),
      cuarzo: /cuarzo/.test(t),
      granito: /granito/.test(t),
      marmol: /marmol/.test(t),
      porcelanato: /porcelanato/.test(t),
      grano: /grano\s+lavado/.test(t),
    };
    const n = Object.values(hay).filter(Boolean).length;
    if (n === 0) return 'Otro';
    if (n === 1) {
      if (hay.sinterizada) return 'Piedra sinterizada';
      if (hay.cuarzo) return 'Cuarzo';
      if (hay.granito) return 'Granito';
      if (hay.marmol) return 'Mármol';
      if (hay.porcelanato) return 'Porcelanato';
      return 'Grano lavado';
    }
    if (n === 2 && hay.sinterizada && hay.cuarzo && modo !== 'suma') return 'Piedra sinterizada o cuarzo';
    return 'Mixto (varios materiales)';
  }

  function interpretar(texto) {
    let s = normalizar(texto);
    const r = {
      titulo: '',
      tipo: '',
      cliente: '',
      atencion: '',
      descripcion: '',
      grupos: [],
      modo: 'suma',
      tiempoEntrega: '',
      anticipo: null,
      advertencias: [],
    };

    // Tiempo de entrega y forma de pago pueden decirse en cualquier parte.
    const me = s.match(ENTREGA_RE);
    if (me) {
      r.tiempoEntrega = limpiarLinea(me[1]);
      s = s.replace(me[0], '\n');
    }
    const mp = s.match(PAGO_RE);
    if (mp) {
      const pct = mp[1].match(/(\d{1,3})\s*%|(\d{1,3})\s*por\s*ciento/i);
      if (pct) r.anticipo = Number(pct[1] || pct[2]);
      s = s.replace(mp[0], '\n');
    }

    s = prepararValoresFijos(s);

    // Medidas.
    const medidas = [];
    MEDIDA_RE.lastIndex = 0;
    let m;
    while ((m = MEDIDA_RE.exec(s))) {
      if (m[8] !== undefined) {
        medidas.push({ index: m.index, end: m.index + m[0].length, cantidad: null, unidad: 'fijo', precio: null, dicho: Number(m[8]) });
      } else if (m[1] !== undefined) {
        medidas.push({
          index: m.index,
          end: m.index + m[0].length,
          cantidad: Number(m[1]),
          unidad: (m[2] || 'ml').toLowerCase(),
          precio: Number(m[3]),
          dicho: m[4] !== undefined ? Number(m[4]) : null,
        });
      } else {
        medidas.push({
          index: m.index,
          end: m.index + m[0].length,
          cantidad: Number(m[5]),
          unidad: m[6].toLowerCase(),
          precio: null,
          dicho: Number(m[7]),
        });
      }
    }

    const cabecera = medidas.length ? s.slice(0, medidas[0].index) : s;

    // Partes de la cabecera según palabras clave.
    const kws = [];
    KW_RE.lastIndex = 0;
    let k;
    while ((k = KW_RE.exec(cabecera))) {
      const nombre = sinTildes(k[1].toLowerCase()).replace(/\s+/g, ' ');
      const clave = nombre.startsWith('proforma') ? 'titulo' : nombre.startsWith('atenci') ? 'atencion' : nombre.startsWith('descrip') ? 'descripcion' : 'cliente';
      kws.push({ clave, inicio: k.index, fin: k.index + k[0].length });
    }
    const partes = kws.map((kw, i) => ({ clave: kw.clave, texto: cabecera.slice(kw.fin, i + 1 < kws.length ? kws[i + 1].inicio : cabecera.length) }));
    const antesDeClaves = kws.length ? cabecera.slice(0, kws[0].inicio) : cabecera;

    let grupoActual = null;
    function nuevoGrupo(nombre) {
      grupoActual = { nombre: capitalizar(limpiarLinea(nombre || '').toLowerCase()), lineas: [], totalDicho: null };
      r.grupos.push(grupoActual);
      return grupoActual;
    }

    /* Procesa el tramo anterior a una medida: devuelve el área y abre
       un grupo nuevo si aparece "opción …" o el nombre de un material. */
    function tramoAntesDeMedida(texto, esPrimero) {
      let resto = texto;
      let nombreOpcion = null;
      OPCION_RE.lastIndex = 0;
      const ops = [...texto.matchAll(OPCION_RE)];
      if (ops.length) {
        const ult = ops[ops.length - 1];
        resto = texto.slice(ult.index + ult[0].length);
        const previo = texto.slice(0, ult.index);
        const sep = separarArea(resto);
        nombreOpcion = sep.resto.join(' ');
        if (!nombreOpcion && MATERIAL_RE.test(sep.area)) {
          // "opción cuarzo negro recepción" en una sola línea corta
          const words = sep.area.split(' ');
          const a = areaDesdePalabras(words);
          if (a && a.antes) {
            nombreOpcion = a.antes;
            sep.area = a.area;
          }
        }
        nuevoGrupo(nombreOpcion || `Opción ${r.grupos.length + 1}`);
        return { area: sep.area, sobrante: previo.split('\n').map(limpiarLinea).filter(Boolean) };
      }
      const sep = separarArea(resto);
      const sobrante = sep.resto.slice();
      if (sobrante.length && esEncabezadoMaterial(sobrante[sobrante.length - 1])) {
        const nombre = sobrante.pop();
        if (!(esPrimero && sobrante.length === 0 && !r.grupos.length && nombre.split(' ').length > 3)) {
          nuevoGrupo(nombre);
        } else {
          sobrante.push(nombre);
        }
      }
      return { area: sep.area, sobrante };
    }

    // Encabezado: el último bloque contiene el área de la primera medida.
    let primerArea = '';
    if (medidas.length) {
      const ultimoBloque = partes.length ? partes[partes.length - 1] : { clave: 'descripcion', texto: antesDeClaves };
      const t = tramoAntesDeMedida(ultimoBloque.texto, true);
      primerArea = t.area;
      ultimoBloque.texto = t.sobrante.join('\n');
      if (!partes.length && ultimoBloque.texto) partes.push(ultimoBloque);
    }
    for (const p of partes) {
      // Renglones que empiezan con mayúscula son frases aparte ("…brillante. Colocación de…").
      const valor = p.texto
        .split('\n')
        .map(limpiarLinea)
        .filter(Boolean)
        .reduce((acc, l) => (!acc ? l : /[.;:]$/.test(acc) || !/^[A-ZÁÉÍÓÚÑ]/.test(l) ? acc + ' ' + l : acc + '. ' + l), '');
      if (!valor) continue;
      if (p.clave === 'titulo') r.titulo = valor.toLowerCase();
      else if (p.clave === 'atencion') r.atencion = formatearAtencion(valor);
      else if (p.clave === 'cliente') r.cliente = nombrePropio(valor);
      else r.descripcion = capitalizar(valor);
    }
    // "Cliente Ing. Rolando Vallejo" sin "atención": es una persona, va en Atención.
    if (!r.atencion && r.cliente && TRATAMIENTOS.some(([re]) => re.test(r.cliente))) {
      r.atencion = formatearAtencion(r.cliente);
      r.cliente = '';
    }

    // Medidas y tramos intermedios.
    medidas.forEach((med, i) => {
      let area = primerArea;
      if (i > 0) {
        let tramo = s.slice(medidas[i - 1].end, med.index);
        tramo = tramo.replace(TOTAL_RE, (_, n) => {
          if (grupoActual) grupoActual.totalDicho = Number(n);
          return '\n';
        });
        const t = tramoAntesDeMedida(tramo, false);
        area = t.area;
        if (t.sobrante.length) r.advertencias.push(`Texto no usado: "${t.sobrante.join(' ')}"`);
      }
      if (!grupoActual) nuevoGrupo('');
      const subtotal = med.precio !== null ? redondear(med.cantidad * med.precio) : med.dicho;
      if (med.unidad === 'fijo') area = area.replace(/\s+(?:valor|precio(?:\s+fijo)?)$/i, '');
      const linea = { area: capitalizar(area || 'Área'), cantidad: med.cantidad, unidad: med.unidad, precio: med.precio, subtotal };
      if (med.precio !== null && med.dicho !== null && Math.abs(med.dicho - subtotal) > 0.009) {
        r.advertencias.push(
          `${linea.area}: ${med.cantidad} × ${med.precio} = ${subtotal.toFixed(2)} (el dictado decía ${med.dicho}). Se usó el valor calculado.`
        );
      }
      grupoActual.lineas.push(linea);
    });

    // Totales al final.
    if (medidas.length) {
      const cola = s.slice(medidas[medidas.length - 1].end);
      let mt;
      TOTAL_RE.lastIndex = 0;
      const totales = [];
      while ((mt = TOTAL_RE.exec(cola))) totales.push(Number(mt[1]));
      if (totales.length && grupoActual) grupoActual.totalDicho = totales[totales.length - 1];
    }

    // Modo: si hay varios grupos y cada uno tiene su total, son alternativas.
    if (r.grupos.length > 1) {
      const conTotal = r.grupos.filter((g) => g.totalDicho !== null).length;
      r.modo = conTotal >= 2 || conTotal === 0 ? 'opciones' : 'suma';
    }

    // Verificación de totales dictados.
    const sumaGrupo = (g) => redondear(g.lineas.reduce((a, l) => a + (l.subtotal || 0), 0));
    if (r.modo === 'opciones') {
      r.grupos.forEach((g, i) => {
        const calc = sumaGrupo(g);
        if (g.totalDicho !== null && Math.abs(g.totalDicho - calc) > 0.009) {
          r.advertencias.push(`Total de ${g.nombre || 'opción ' + (i + 1)}: calculado ${calc.toFixed(2)} (el dictado decía ${g.totalDicho}).`);
        }
      });
    } else {
      const calc = redondear(r.grupos.reduce((a, g) => a + sumaGrupo(g), 0));
      const dicho = r.grupos.length ? r.grupos[r.grupos.length - 1].totalDicho : null;
      if (dicho !== null && Math.abs(dicho - calc) > 0.009) {
        r.advertencias.push(`Total: calculado ${calc.toFixed(2)} (el dictado decía ${dicho}).`);
      }
    }
    r.grupos.forEach((g) => delete g.totalDicho);

    if (!medidas.length) r.advertencias.push('No se encontraron medidas. Dicte, por ejemplo: "cocina 3 metros por 120".');

    // Con un solo grupo, "sinterizada o cuarzo" es una alternativa, no una mezcla.
    r.tipo = detectarTipo([r.titulo, r.descripcion, ...r.grupos.map((g) => g.nombre)].join(' '), r.grupos.length > 1 ? r.modo : 'opciones');
    if (!r.titulo) r.titulo = tituloPorTipo(r.tipo);
    return r;
  }

  function tituloPorTipo(tipo) {
    if (!tipo || tipo === 'Otro') return '';
    if (tipo.startsWith('Mixto')) return 'mesones y revestimientos';
    return tipo.toLowerCase();
  }

  return { interpretar, normalizar, detectarTipo, tituloPorTipo, redondear, formatearAtencion, nombrePropio, TIPOS };
});
