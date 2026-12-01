const test = require('node:test');
const assert = require('node:assert/strict');
const { interpretar } = require('../js/parser.js');

const resumen = (r) =>
  r.grupos.map((g) => ({ nombre: g.nombre, lineas: g.lineas.map((l) => [l.area, l.cantidad, l.unidad, l.precio, l.subtotal]) }));

test('mensaje tipo WhatsApp con un solo grupo', () => {
  const r = interpretar(`Proforma de Piedra sinterizada o Cuarzo
Atención
Sra Ana
Descripción
Fabricación e Instituciones de cuarzo o piedra sinterizada en muebles de cocina backsplash y baños
Cocina y cascada
10ml x120=1200
Baños
2ml x120 = 240
Backsplash o pared
7.80ml x 100= 780
    Total= 2220`);
  assert.equal(r.titulo, 'piedra sinterizada o cuarzo');
  assert.equal(r.atencion, 'Sra. Ana');
  assert.equal(r.descripcion, 'Fabricación e instalación de cuarzo o piedra sinterizada en muebles de cocina backsplash y baños');
  assert.equal(r.modo, 'suma');
  assert.equal(r.tipo, 'Piedra sinterizada o cuarzo');
  assert.deepEqual(resumen(r), [
    {
      nombre: '',
      lineas: [
        ['Cocina y cascada', 10, 'ml', 120, 1200],
        ['Baños', 2, 'ml', 120, 240],
        ['Backsplash o pared', 7.8, 'ml', 100, 780],
      ],
    },
  ]);
  assert.deepEqual(r.advertencias, []);
});

test('dos alternativas de material con su propio total', () => {
  const r = interpretar(`Proforma de piedra sinterizada y cuarzo
Atenció
Arq Juan Pérez
Descripción
Fabricación e instalaciones de mesones de cuarzo negro o piedra sinterizada
Cuarzo Negro:
Recepcion
3ml x 150=450
Gerencia
4.20 mi x150=630
             Total=1080
Piedra sinterizada:
Recepción
3ml x130=390
Gerencia
4.20ml x130=545
     Total  =935`);
  assert.equal(r.atencion, 'Arq. Juan Pérez');
  assert.equal(r.modo, 'opciones');
  assert.equal(r.tipo, 'Piedra sinterizada o cuarzo');
  assert.deepEqual(resumen(r), [
    { nombre: 'Cuarzo negro', lineas: [['Recepcion', 3, 'ml', 150, 450], ['Gerencia', 4.2, 'ml', 150, 630]] },
    { nombre: 'Piedra sinterizada', lineas: [['Recepción', 3, 'ml', 130, 390], ['Gerencia', 4.2, 'ml', 130, 546]] },
  ]);
  assert.equal(r.advertencias.length, 2); // 545 -> 546 y total 935 -> 936
});

test('sin unidad, con dos puntos y subtotales mal calculados', () => {
  const r = interpretar(`Proforma de mesones de piedra sinterizada
Atención :
Arq Juan Pérez
Descripción
Fabricación de mesones en piedra sinterizada  incluye mano de obra instalación
Recepción:
3mlx 130= 390
Gerencia
4.20 x130=545
Counter:
2.81x 180=505
       Total= 1440`);
  assert.equal(r.titulo, 'mesones de piedra sinterizada');
  assert.equal(r.tipo, 'Piedra sinterizada');
  assert.deepEqual(resumen(r)[0].lineas, [
    ['Recepción', 3, 'ml', 130, 390],
    ['Gerencia', 4.2, 'ml', 130, 546],
    ['Counter', 2.81, 'ml', 180, 505.8],
  ]);
  assert.equal(r.advertencias.length, 3);
});

test('dictado por voz en una sola línea', () => {
  const r = interpretar(
    'proforma de cuarzo atención señora ana lópez descripción mesón de cocina en cuarzo blanco cocina 3 metros por 120 isla 2 punto 5 metros lineales por 150 dólares tiempo de entrega 10 días forma de pago 60% inicio de obra'
  );
  assert.equal(r.atencion, 'Sra. Ana López');
  assert.equal(r.descripcion, 'Mesón de cocina en cuarzo blanco');
  assert.equal(r.tiempoEntrega, '10 días');
  assert.equal(r.anticipo, 60);
  assert.deepEqual(resumen(r)[0].lineas, [
    ['Cocina', 3, 'ml', 120, 360],
    ['Isla', 2.5, 'ml', 150, 375],
  ]);
});

test('dictado por voz con pausas, áreas con calificador y m2', () => {
  const r = interpretar(`proforma de granito cliente conjunto los álamos atención ingeniero luis vega
descripción fabricación e instalación de mesones de granito negro san gabriel
baños mujeres 5,81 metros por 101
baños hombres 3.74 metros por 101
paredes de ascensores 18 metros cuadrados por 135`);
  assert.equal(r.cliente, 'Conjunto los Álamos');
  assert.equal(r.atencion, 'Ing. Luis Vega');
  assert.deepEqual(resumen(r)[0].lineas, [
    ['Baños mujeres', 5.81, 'ml', 101, 586.81],
    ['Baños hombres', 3.74, 'ml', 101, 377.74],
    ['Paredes de ascensores', 18, 'm2', 135, 2430],
  ]);
});

test('varios trabajos con valores fijos sin metros', () => {
  const r = interpretar(`Proforma de trabajo de piedra sinterizada
Cliente Ing Luis Vega
Descripción
Fabricación e instalación de barrederas de piedra sinterizada color negro brillante
Colocación de plancha de piedra en pared y arreglo mesones
Barrederas :
20 ml x 20= 400
Instalación pared:
300 dólares
Arreglo meson:
100
Total 800`);
  assert.equal(r.titulo, 'trabajo de piedra sinterizada');
  assert.equal(r.atencion, 'Ing. Luis Vega');
  assert.equal(r.cliente, '');
  assert.equal(
    r.descripcion,
    'Fabricación e instalación de barrederas de piedra sinterizada color negro brillante. Colocación de plancha de piedra en pared y arreglo mesones'
  );
  assert.deepEqual(resumen(r)[0].lineas, [
    ['Barrederas', 20, 'ml', 20, 400],
    ['Instalación pared', null, 'fijo', null, 300],
    ['Arreglo meson', null, 'fijo', null, 100],
  ]);
  assert.deepEqual(r.advertencias, []);
});

test('valor fijo dictado en la misma línea', () => {
  const r = interpretar('arreglo de mesón valor 100 dólares\ninstalación de pared: 300\ncocina 2 metros por 120');
  assert.deepEqual(resumen(r)[0].lineas, [
    ['Arreglo de mesón', null, 'fijo', null, 100],
    ['Instalación de pared', null, 'fijo', null, 300],
    ['Cocina', 2, 'ml', 120, 240],
  ]);
});

test('opciones dichas con la palabra opción y precio global', () => {
  const r = interpretar(`proforma de piedra sinterizada atención arquitecto juan pérez descripción aumento de cascada en counter
opción piedra sinterizada blanca
counter 1.80 metros = 300
opción cuarzo blanco
counter 1.80 metros por 150`);
  assert.equal(r.modo, 'opciones');
  assert.deepEqual(resumen(r), [
    { nombre: 'Piedra sinterizada blanca', lineas: [['Counter', 1.8, 'ml', null, 300]] },
    { nombre: 'Cuarzo blanco', lineas: [['Counter', 1.8, 'ml', 150, 270]] },
  ]);
});
