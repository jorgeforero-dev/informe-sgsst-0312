const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../src/logic.js');

const demo = (f) => L.leerRespaldo(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'ejemplos', f), 'utf8'))).estado;

test('la Tabla de Valores suma 100 y tiene 60 ítems únicos', () => {
  const items = L.DATA.items;
  assert.equal(items.length, 60);
  assert.equal(new Set(items.map((i) => i.codigo)).size, 60);
  assert.equal(L.redondear(items.reduce((s, i) => s + i.peso, 0)), 100);
});

test('pesos por ciclo PHVA: 25 / 60 / 5 / 10', () => {
  const e = L.evaluar('60', {});
  assert.deepEqual(L.CICLOS.map((c) => e.ciclo[c].max), [25, 60, 5, 10]);
});

test('subtotales por estándar del Art. 27', () => {
  const g = L.resumenPorEstandar(L.evaluar('60', {}));
  const por = (txt) => g.find((x) => x.estandar.startsWith(txt));
  assert.equal(por('Recursos financieros').max, 4);
  assert.equal(por('Capacitación en el SG-SST').max, 6);
  assert.equal(por('Condiciones de salud').max, 9);
  assert.equal(por('Identificación de peligros').max, 15);
  assert.equal(por('Medidas de prevención').max, 15);
  assert.equal(por('Plan de prevención, preparación').max, 10);
});

test('selección de tabla (Arts. 3, 7, 8, 9, 15, 16)', () => {
  const t = (trabajadores, riesgo, agropecuaria) => L.seleccionarTabla({ trabajadores, riesgo, agropecuaria }).tabla;
  assert.equal(t(10, 'III'), '7');
  assert.equal(t(10, 'IV'), '60');
  assert.equal(t(11, 'I'), '21');
  assert.equal(t(50, 'III'), '21');
  assert.equal(t(50, 'V'), '60');
  assert.equal(t(51, 'I'), '60');
  assert.equal(t(500, 'V'), '60');
  assert.equal(t(5, 'II', true), null);
  assert.equal(t(5, 'IV', true), '60');
  assert.ok(L.seleccionarTabla({ trabajadores: 0, riesgo: 'I' }).error);
  assert.ok(L.seleccionarTabla({ trabajadores: 5, riesgo: '' }).error);
});

test('valoración Art. 28 y bordes', () => {
  assert.equal(L.valorar(59.99).nivel, 'CRÍTICO');
  assert.equal(L.valorar(60).nivel, 'MODERADAMENTE ACEPTABLE');
  assert.equal(L.valorar(85).nivel, 'MODERADAMENTE ACEPTABLE');
  assert.equal(L.valorar(85.01).nivel, 'ACEPTABLE');
  assert.equal(L.valorar(100).plan, false);
});

test('todo Cumple = 100 % en las tres tablas', () => {
  for (const tabla of ['7', '21', '60']) {
    const todo = Object.fromEntries(L.DATA.items.map((i) => [i.codigo, 'Cumple']));
    const e = L.evaluar(tabla, todo);
    assert.equal(e.puntaje, 100, tabla);
    assert.equal(e.valoracion.nivel, 'ACEPTABLE');
  }
});

test('tablas de 7 y 21: cantidad de estándares y códigos válidos', () => {
  assert.equal(L.DATA.tablas['7'].estandares.length, 7);
  assert.equal(L.DATA.tablas['21'].estandares.length, 21);
  const validos = new Set(L.DATA.items.map((i) => i.codigo));
  for (const t of ['7', '21']) L.DATA.tablas[t].estandares.forEach((e) => e.codigos.forEach((c) => assert.ok(validos.has(c), c)));
});

test('ítems no aplicables reciben puntaje máximo; sin responder suma cero', () => {
  const e = L.evaluar('7', {});
  assert.equal(e.conteo.noAplica, 60 - e.aplicables);
  assert.equal(e.conteo.pendiente, e.aplicables);
  const noAplicaPts = e.filas.filter((f) => !f.aplica).reduce((s, f) => s + f.puntos, 0);
  assert.equal(L.redondear(noAplicaPts), e.puntaje);
  assert.equal(e.completa, false);
});

test('en la tabla de 60 sin responder = 0 %', () => {
  const e = L.evaluar('60', {});
  assert.equal(e.puntaje, 0);
  assert.equal(e.valoracion.nivel, 'CRÍTICO');
});

test('ejemplos de demostración', () => {
  const m = demo('respaldo_demo_60_moderado.json');
  const e = L.evaluar(L.seleccionarTabla(m.company).tabla, m.answers);
  assert.equal(e.puntaje, 76);
  assert.equal(e.valoracion.nivel, 'MODERADAMENTE ACEPTABLE');
  const c = demo('respaldo_demo_60_critico.json');
  assert.equal(L.evaluar('60', c.answers).valoracion.nivel, 'CRÍTICO');
  const m21 = demo('respaldo_demo_21.json');
  assert.equal(L.seleccionarTabla(m21.company).tabla, '21');
  assert.equal(L.evaluar('21', m21.answers).puntaje, 99); // 3.1.4 pesa 1
});

test('leer respaldo del sistema original y advertir códigos desconocidos', () => {
  const r = L.leerRespaldo({ company: { razon: 'X' }, answers: { '1.1.1': 'Cumple', '9.9.9': 'Cumple', '1.1.2': 'Quizás' }, evidences: { '1.1.1': '' }, plan: {} });
  assert.equal(r.estado.answers['1.1.1'], 'Cumple');
  assert.equal(r.advertencias.length, 2);
  assert.throws(() => L.leerRespaldo(null));
});

/* ---------- Catálogo (Art. 27) ---------- */
test('catálogo: la suma de pesos es exactamente 100 (sin tolerancia)', () => {
  // Todos los pesos son múltiplos de 0.25, por lo que la suma en coma flotante es exacta.
  assert.equal(L.DATA.items.reduce((s, i) => s + i.peso, 0), 100);
  assert.equal(L.DATA.items.reduce((s, i) => s + Math.round(i.peso * 100), 0), 10000);
  const porCiclo = {};
  L.DATA.items.forEach((i) => { porCiclo[i.ciclo] = (porCiclo[i.ciclo] || 0) + i.peso; });
  assert.deepEqual(porCiclo, { PLANEAR: 25, HACER: 60, VERIFICAR: 5, ACTUAR: 10 });
});

test('catálogo: sin códigos duplicados, con formato válido y pesos positivos', () => {
  const cods = L.DATA.items.map((i) => i.codigo);
  assert.equal(cods.length, 60);
  assert.equal(new Set(cods).size, cods.length);
  cods.forEach((c) => assert.match(c, /^[1-7]\.\d{1,2}\.\d{1,2}$/));
  L.DATA.items.forEach((i) => {
    assert.ok(i.peso > 0, i.codigo);
    assert.equal((i.peso * 4) % 1, 0, `${i.codigo} no es múltiplo de 0,25`);
    assert.ok(L.CICLOS.includes(i.ciclo), i.codigo);
    assert.ok(i.item && i.estandar && i.grupo, i.codigo);
  });
});

test('tablas de 7 y 21: sin códigos repetidos entre estándares distintos del mismo ítem', () => {
  for (const t of ['7', '21']) {
    const n = L.DATA.tablas[t].estandares.map((e) => e.n);
    assert.deepEqual(n, n.map((_, i) => i + 1));
    const todos = L.DATA.tablas[t].estandares.flatMap((e) => e.codigos);
    assert.equal(new Set(todos).size, todos.length, `códigos repetidos en la tabla ${t}`);
  }
});

/* ---------- Art. 7: unidades agropecuarias ---------- */
test('Art. 7: agropecuaria con ≤ 10 trabajadores y riesgo I–III → alerta con 3 estándares, sin tabla', () => {
  for (const riesgo of ['I', 'II', 'III']) {
    const r = L.seleccionarTabla({ trabajadores: 10, riesgo, agropecuaria: true });
    assert.equal(r.tabla, null);
    assert.equal(r.alerta, true);
    assert.equal(r.articulo, 'Art. 7');
    assert.equal(r.obligaciones.length, 3);
    assert.ok(!r.error);
  }
});

test('Art. 7: no aplica con más de 10 trabajadores ni con riesgo IV–V', () => {
  assert.equal(L.seleccionarTabla({ trabajadores: 11, riesgo: 'II', agropecuaria: true }).tabla, '21');
  assert.equal(L.seleccionarTabla({ trabajadores: 10, riesgo: 'IV', agropecuaria: true }).tabla, '60');
  assert.equal(L.seleccionarTabla({ trabajadores: 10, riesgo: 'II', agropecuaria: false }).tabla, '7');
});

/* ---------- Art. 28: fecha límite de reporte a la ARL ---------- */
test('sumarMeses: casos comunes, fin de mes, bisiesto y cambio de año', () => {
  assert.equal(L.sumarMeses('2026-12-18', 3), '2027-03-18');
  assert.equal(L.sumarMeses('2026-12-18', 6), '2027-06-18');
  assert.equal(L.sumarMeses('2026-08-31', 6), '2027-02-28');
  assert.equal(L.sumarMeses('2027-11-30', 3), '2028-02-29'); // 2028 es bisiesto
  assert.equal(L.sumarMeses('2026-11-30', 3), '2027-02-28');
  assert.equal(L.sumarMeses('2026-01-31', 1), '2026-02-28');
  assert.equal(L.sumarMeses('2026-10-15', 3), '2027-01-15');
});

test('sumarMeses: fechas inválidas devuelven null', () => {
  for (const x of ['', null, undefined, '18/12/2026', '2026-13-01', '2026-02-30', 'abc']) assert.equal(L.sumarMeses(x, 3), null, String(x));
});

test('plazoARL: crítico = 3 meses, moderado = 6 meses, aceptable = sin reporte', () => {
  const c = L.plazoARL(59, '2026-12-18');
  assert.equal(c.aplica, true); assert.equal(c.meses, 3); assert.equal(c.fechaLimite, '2027-03-18');
  const m = L.plazoARL(60, '2026-12-18');
  assert.equal(m.meses, 6); assert.equal(m.fechaLimite, '2027-06-18');
  assert.equal(L.plazoARL(85, '2026-12-18').meses, 6);
  const a = L.plazoARL(85.5, '2026-12-18');
  assert.equal(a.aplica, false); assert.equal(a.fechaLimite, null);
  assert.match(a.texto, /Plan Anual de Trabajo/);
});

test('plazoARL: sin fecha de aplicación pide la fecha y no inventa una', () => {
  const r = L.plazoARL(30, '');
  assert.equal(r.fechaLimite, null);
  assert.match(r.texto, /fecha de aplicación/);
});

test('plazoARL es coherente con la evaluación completa', () => {
  const m = demo('respaldo_demo_60_critico.json');
  const e = L.evaluar('60', m.answers);
  assert.equal(L.plazoARL(e.puntaje, m.company.fecha).meses, 3);
});

/* ---------- Respaldo: plan e imágenes ---------- */
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
test('leerRespaldo conserva imágenes PNG/JPEG válidas, descarta otras y limita a 4 por ítem', () => {
  const ok = { dataUrl: PX, w: 1, h: 1, nombre: 'foto.png' };
  const r = L.leerRespaldo({ company: {}, answers: {}, plan: { '4.1.1': { actividad: 'x', imagenes: [ok, ok, ok, ok, ok, { dataUrl: 'javascript:alert(1)', w: 1, h: 1 }, { dataUrl: 'data:text/html;base64,AAAA', w: 1, h: 1 }] } } });
  assert.equal(r.estado.plan['4.1.1'].imagenes.length, L.MAX_IMAGENES_POR_ITEM);
  const r2 = L.leerRespaldo({ company: {}, answers: {}, plan: { '4.1.1': { imagenes: [{ dataUrl: 'data:image/svg+xml;base64,AAAA', w: 1, h: 1 }, { dataUrl: PX, w: 0, h: 1 }] } } });
  assert.equal(r2.estado.plan['4.1.1'].imagenes.length, 0);
  assert.equal(r2.advertencias.length, 2);
});

test('leerRespaldo normaliza el plan (solo campos conocidos, textos y estado válido)', () => {
  const r = L.leerRespaldo({ company: {}, answers: {}, plan: { '1.1.1': { actividad: 5, responsable: null, estado: 'Raro', extra: 'x' }, '9.9.9': { actividad: 'y' } } });
  assert.deepEqual(Object.keys(r.estado.plan), ['1.1.1']);
  assert.equal(r.estado.plan['1.1.1'].actividad, '5');
  assert.equal(r.estado.plan['1.1.1'].responsable, '');
  assert.equal(r.estado.plan['1.1.1'].estado, 'Pendiente');
  assert.ok(!('extra' in r.estado.plan['1.1.1']));
});

/* ---------- Ejemplos embebidos (funcionan con file://) ---------- */
test('data/ejemplos.js está sincronizado con ejemplos/*.json', () => {
  const emb = require('../data/ejemplos.js');
  const dir = path.join(__dirname, '..', 'ejemplos');
  const archivos = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(archivos.length >= 4);
  archivos.forEach((f) => {
    const clave = f.replace(/\.json$/, '');
    assert.deepEqual(emb[clave], JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')), `${clave} desactualizado: ejecute npm run build:ejemplos`);
  });
  assert.equal(Object.keys(emb).length, archivos.length);
});

test('los ejemplos embebidos se leen sin advertencias', () => {
  const emb = require('../data/ejemplos.js');
  Object.entries(emb).forEach(([k, v]) => assert.deepEqual(L.leerRespaldo(v).advertencias, [], k));
});
