const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const L = require('../src/logic.js');
const R = require('../src/report.js');

async function xmlDe(buf) { // lee word/document.xml del .docx
  const zip = await require('jszip').loadAsync(buf);
  return zip.file('word/document.xml').async('string');
}

async function generar(archivo, opciones) {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'ejemplos', archivo), 'utf8'));
  const { estado } = L.leerRespaldo(raw);
  const info = L.seleccionarTabla(estado.company);
  const ev = L.evaluar(info.tabla, estado.answers);
  const buf = await R.generarBuffer({ estado, evaluacion: ev, tablaInfo: info, opciones });
  return { buf, ev, texto: (await xmlDe(buf) || '').replace(/<[^>]+>/g, ' ') };
}

test('el informe es un .docx válido y contiene lo esencial', async () => {
  const { buf, texto } = await generar('respaldo_demo_60_moderado.json');
  assert.equal(buf.subarray(0, 2).toString(), 'PK');
  for (const frag of ['Resolución 0312 de 2019', 'MODERADAMENTE ACEPTABLE', 'Artículo 28', 'Plan de Mejoramiento', 'EMPRESA DEMO', 'Firma del Empleador']) {
    assert.ok(texto.includes(frag), frag);
  }
});

test('con 100 % no se genera Anexo B; con ítems por mejorar sí', async () => {
  const todo = await generar('respaldo_demo_7.json');
  assert.ok(!todo.texto.includes('Anexo B'));
  assert.ok(todo.texto.includes('ACEPTABLE'));
  const mod = await generar('respaldo_demo_60_moderado.json');
  assert.ok(mod.texto.includes('Anexo B'));
});

test('el anexo A es opcional', async () => {
  const con = await generar('respaldo_demo_21.json', { anexo: true });
  const sin = await generar('respaldo_demo_21.json', { anexo: false });
  assert.ok(con.texto.includes('Anexo A'));
  assert.ok(!sin.texto.includes('Anexo A'));
});

/* ---------- Calidad del documento Word ---------- */
const PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';

async function xmlCrudo(archivo, mutar) {
  const raw = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'ejemplos', archivo), 'utf8'));
  if (mutar) mutar(raw);
  const { estado } = L.leerRespaldo(raw);
  const info = L.seleccionarTabla(estado.company);
  const ev = L.evaluar(info.tabla, estado.answers);
  const buf = await R.generarBuffer({ estado, evaluacion: ev, tablaInfo: info, opciones: { anexo: true } });
  return xmlDe(buf);
}

test('todas las filas de todas las tablas llevan cantSplit (no se parten entre páginas)', async () => {
  const xml = await xmlCrudo('respaldo_demo_60_moderado.json');
  const filas = (xml.match(/<w:tr[ >]/g) || []).length;
  const sinPartir = (xml.match(/<w:cantSplit\b/g) || []).length;
  assert.ok(filas > 100);
  assert.equal(sinPartir, filas);
});

test('las tablas largas (≥ 6 filas) repiten el encabezado en cada página (tblHeader)', async () => {
  const xml = await xmlCrudo('respaldo_demo_60_moderado.json');
  const tablas = xml.split('<w:tbl>').slice(1).map((t) => t.split('</w:tbl>')[0]);
  const largas = tablas.filter((t) => (t.match(/<w:tr[ >]/g) || []).length >= 6);
  assert.ok(largas.length >= 3, 'se esperaban al menos 3 tablas largas (PHVA/estándares, anexo A, plan)');
  largas.forEach((t) => {
    const primera = t.slice(t.indexOf('<w:tr'), t.indexOf('</w:tr>'));
    assert.ok(primera.includes('<w:tblHeader'), 'la primera fila de una tabla larga debe ser encabezado repetible');
    assert.equal((t.match(/<w:tblHeader/g) || []).length, 1);
  });
});

test('el informe incluye la fecha límite de reporte a la ARL (Art. 28)', async () => {
  const mod = (await generar('respaldo_demo_60_moderado.json')).texto;       // 76 % → 6 meses desde 18/12/2026
  assert.ok(mod.includes('Plazo de reporte a la ARL'));
  assert.ok(mod.includes('18/06/2027'));
  const cri = (await generar('respaldo_demo_60_critico.json')).texto;        // crítico → 3 meses
  assert.ok(cri.includes('18/03/2027'));
  const ace = (await generar('respaldo_demo_7.json')).texto;                 // aceptable → sin reporte
  assert.ok(ace.includes('Plan Anual de Trabajo'));
  assert.ok(!ace.includes('a más tardar el'));
});

test('imágenes del plan: aparecen en el Anexo C y nunca desbordan el área útil', async () => {
  const xml = await xmlCrudo('respaldo_demo_60_moderado.json', (r) => {
    r.plan['4.1.4'].imagenes = [{ dataUrl: PX, w: 4000, h: 3000, nombre: 'captura.png' }, { dataUrl: PX, w: 300, h: 900, nombre: 'alta.png' }];
    r.plan['4.2.1'] = { actividad: 'x', imagenes: [{ dataUrl: PX, w: 200, h: 100 }] };
  });
  const texto = xml.replace(/<[^>]+>/g, ' ');
  assert.ok(texto.includes('Anexo C'));
  assert.ok(texto.includes('4.1.4'));
  const ext = [...xml.matchAll(/<wp:extent cx="(\d+)" cy="(\d+)"/g)].map((m) => [Number(m[1]) / 9525, Number(m[2]) / 9525]);
  assert.ok(ext.length >= 3);
  ext.forEach(([w, h]) => {
    assert.ok(w <= R.LIMITES.anchoUtilPx + 1, `ancho ${w}px excede el área útil`);
    assert.ok(h <= 700, `alto ${h}px excede lo razonable para una página`);
  });
});

test('sin imágenes no hay Anexo C; imágenes de ítems que cumplen se ignoran', async () => {
  const sin = (await xmlCrudo('respaldo_demo_60_moderado.json')).replace(/<[^>]+>/g, ' ');
  assert.ok(!sin.includes('Anexo C'));
  const cumple = (await xmlCrudo('respaldo_demo_60_moderado.json', (r) => { r.plan['1.1.1'] = { imagenes: [{ dataUrl: PX, w: 10, h: 10 }] }; })).replace(/<[^>]+>/g, ' ');
  assert.ok(!cumple.includes('Anexo C'));
});

test('ajustar: conserva proporción, no amplía y cabe en la caja', () => {
  const a = R.ajustar({ w: 4000, h: 3000 }, 460, 330);
  assert.ok(a.w <= 460 && a.h <= 330);
  assert.ok(Math.abs(a.w / a.h - 4 / 3) < 0.02);
  assert.deepEqual(R.ajustar({ w: 100, h: 50 }, 460, 330), { w: 100, h: 50 });
  const alta = R.ajustar({ w: 300, h: 900 }, 460, 330);
  assert.ok(alta.h <= 330 && alta.w >= 1);
});

test('las gráficas incrustadas caben en el ancho útil de la página', () => {
  assert.ok(R.LIMITES.graficaMaxW <= R.LIMITES.anchoUtilPx);
  assert.ok(R.LIMITES.fotoMaxW <= R.LIMITES.anchoUtilPx);
});

test('el paquete .docx es coherente: fontTable referenciado y sin entradas de carpeta', async () => {
  const JSZip = require('jszip');
  const { buf } = await generar('respaldo_demo_60_moderado.json');
  const zip = await JSZip.loadAsync(buf, { createFolders: false });
  const rels = await zip.file('word/_rels/document.xml.rels').async('string');
  assert.ok(rels.includes('relationships/fontTable'));
  assert.ok(zip.file('[Content_Types].xml'));
  assert.equal(Object.values(zip.files).filter((f) => f.dir).length, 0);
});
