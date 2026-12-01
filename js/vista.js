/*
 * Vista previa de la proforma: dibuja en <canvas> las mismas instrucciones que van al PDF
 * (ProformaPDF.construir(...).datos()), así lo que se ve en pantalla es exactamente el PDF.
 * Entiende solo las instrucciones que genera js/pdf.js.
 */
(function (root) {
  'use strict';

  const WIN = { '\x80': '€', '\x85': '…', '\x91': '‘', '\x92': '’', '\x93': '“', '\x94': '”', '\x95': '•', '\x96': '–', '\x97': '—' };
  const cache = new Map();

  function cargarImagen(src) {
    if (!cache.has(src)) {
      cache.set(
        src,
        new Promise((ok) => {
          const i = new Image();
          i.onload = () => ok(i);
          i.onerror = () => ok(null);
          i.src = src;
        })
      );
    }
    return cache.get(src);
  }

  function decodificar(cadena) {
    return cadena
      .slice(1, -1)
      .replace(/\\(.)/g, '$1')
      .replace(/[\x80-\x9f]/g, (c) => WIN[c] || c);
  }

  function dibujarPagina(g, ops, k, imagenes) {
    g.setTransform(k, 0, 0, -k, 0, 792 * k);
    g.lineCap = 'butt';
    let fuente = { nombre: '/F1', size: 10 };
    let tx = 0;
    let ty = 0;
    let matriz = null;
    const color = (a) => `rgb(${a.map((v) => Math.round(Number(v) * 255)).join(',')})`;

    for (const linea of ops) {
      const tokens = linea.match(/\((?:\\.|[^\\)])*\)|[^\s()]+/g) || [];
      const pila = [];
      for (const t of tokens) {
        switch (t) {
          case 'rg': g.fillStyle = color(pila.splice(-3)); break;
          case 'RG': g.strokeStyle = color(pila.splice(-3)); break;
          case 'w': g.lineWidth = Number(pila.pop()); break;
          case 're': {
            const [x, y, w, h] = pila.splice(-4).map(Number);
            g.beginPath();
            g.rect(x, y, w, h);
            break;
          }
          case 'm': {
            const [x, y] = pila.splice(-2).map(Number);
            g.beginPath();
            g.moveTo(x, y);
            break;
          }
          case 'l': { const [x, y] = pila.splice(-2).map(Number); g.lineTo(x, y); break; }
          case 'c': g.bezierCurveTo(...pila.splice(-6).map(Number)); break;
          case 'f': g.fill(); break;
          case 'S': g.stroke(); break;
          case 'B': g.fill(); g.stroke(); break;
          case 'Tf': fuente = { size: Number(pila.pop()), nombre: pila.pop() }; break;
          case 'Td': ty = Number(pila.pop()); tx = Number(pila.pop()); break;
          case 'Tj': {
            const texto = decodificar(pila.pop());
            g.save();
            g.setTransform(k, 0, 0, k, 0, 0);
            g.font = `${fuente.nombre === '/F2' ? 'bold ' : ''}${fuente.size}px Helvetica, Arial, sans-serif`;
            g.fillText(texto, tx, 792 - ty);
            g.restore();
            break;
          }
          case 'cm': matriz = pila.splice(-6).map(Number); break;
          case 'Do': {
            const i = Number(String(pila.pop()).replace('/Im', ''));
            const img = imagenes[i];
            if (img && matriz) {
              g.save();
              g.transform(...matriz);
              g.translate(0, 1);
              g.scale(1, -1);
              g.drawImage(img, 0, 0, 1, 1);
              g.restore();
            }
            break;
          }
          case 'BT': case 'ET': case 'q': case 'Q': break;
          default: pila.push(t);
        }
      }
    }
  }

  // Dibuja todas las páginas dentro del contenedor, al ancho del contenedor.
  async function pintar(contenedor, documento) {
    const { paginas, imagenes } = documento.datos();
    const imgs = await Promise.all(imagenes.map((im) => (im && im.src ? cargarImagen(im.src) : null)));
    const ancho = contenedor.clientWidth || 600;
    const dpr = Math.min(root.devicePixelRatio || 1, 3);
    const k = (ancho / 612) * dpr;
    const lienzos = paginas.map((ops) => {
      const cv = document.createElement('canvas');
      cv.width = Math.round(612 * k);
      cv.height = Math.round(792 * k);
      cv.className = 'pagina';
      const g = cv.getContext('2d');
      g.fillStyle = '#fff';
      g.fillRect(0, 0, cv.width, cv.height);
      dibujarPagina(g, ops, k, imgs);
      return cv;
    });
    contenedor.replaceChildren(...lienzos);
  }

  root.ProformaVista = { pintar };
})(typeof self !== 'undefined' ? self : this);
