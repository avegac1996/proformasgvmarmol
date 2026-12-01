const test = require('node:test');
const assert = require('node:assert/strict');
const { generar, anchoTexto, partirLineas } = require('../js/pdf.js');

const cfg = {
  empresa: 'GV MÁRMOL',
  servicios: 'Granito, Mármol',
  direccion: 'Dirección de prueba',
  telefonos: '000',
  email: 'correo@ejemplo.com',
  ruc: '0000000000001',
  contratista: 'Contratista',
  nota: 'Nota.',
  entrega: '7 días',
};

function proforma(lineas) {
  return {
    numero: 1,
    fecha: '2026-11-30',
    titulo: 'mesones de granito',
    atencion: 'Sra. Ñusta Pérez',
    descripcion: 'Fabricación (con paréntesis) e instalación',
    incluye: 'materiales',
    modo: 'suma',
    tiempoEntrega: '7 días',
    anticipo: 70,
    grupos: [{ nombre: '', lineas }],
  };
}
const texto = (bytes) => Buffer.from(bytes).toString('latin1');

test('genera un PDF válido con xref correcto', () => {
  const s = texto(generar(proforma([{ area: 'Cocina', cantidad: 3.2, unidad: 'ml', precio: 120 }]), cfg));
  assert.ok(s.startsWith('%PDF-1.4'));
  assert.ok(s.endsWith('%%EOF'));
  const xref = Number(s.match(/startxref\n(\d+)/)[1]);
  assert.equal(s.slice(xref, xref + 4), 'xref');
  // cada desplazamiento apunta al inicio de su objeto
  const ofs = [...s.slice(xref).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  ofs.forEach((o, i) => assert.equal(s.slice(o, o + `${i + 1} 0 obj`.length), `${i + 1} 0 obj`));
  assert.ok(s.includes('(PROFORMA)'));
  assert.ok(s.includes('(PROFORMA DE MESONES DE GRANITO)'));
  assert.ok(s.includes('($ 384.00)'));
  assert.ok(s.includes('\\(con paréntesis\\)'.replace('é', '\xe9')));
  assert.ok(s.includes('\xd1usta')); // Ñ en WinAnsi
});

test('muchas líneas pasan a una segunda página', () => {
  const lineas = Array.from({ length: 45 }, (_, i) => ({ area: 'Área ' + i, cantidad: 1, unidad: 'ml', precio: 10 }));
  const s = texto(generar(proforma(lineas), cfg));
  assert.ok(Number(s.match(/\/Count (\d+)/)[1]) >= 2);
  assert.ok(s.includes('continuaci\xf3n'));
});

test('medidas de texto y partición de líneas', () => {
  assert.equal(anchoTexto('a', 10), 5.56);
  const l = partirLineas('uno dos tres cuatro cinco seis siete ocho', 60, 10);
  assert.ok(l.length > 1);
  l.forEach((x) => assert.ok(anchoTexto(x, 10) <= 60 || !x.includes(' ')));
});
