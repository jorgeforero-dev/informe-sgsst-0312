'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { construir } = require('../scripts/build-site.js');

const RAIZ = path.resolve(__dirname, '..');
function tmp() { return fs.mkdtempSync(path.join(os.tmpdir(), 'sgsst-site-')); }

test('el sitio incluye lo necesario para funcionar sin servidor ni internet', () => {
  const d = path.join(tmp(), 'site');
  const { archivos } = construir(d);
  for (const f of ['index.html', 'src/app.js', 'src/logic.js', 'src/report.js', 'data/catalogo.js', 'data/ejemplos.js',
    'vendor/docx.min.js', 'vendor/chart.umd.min.js', 'vendor/jszip.min.js', 'vendor/docx-preview.min.js', '.nojekyll']) {
    assert.ok(archivos.includes(f), 'falta ' + f);
    assert.ok(fs.existsSync(path.join(d, f)));
  }
});

test('el sitio NO publica input/, output/, respaldos reales, .docx, tests ni node_modules', () => {
  // Se colocan archivos "sensibles" en la raíz para comprobar que la lista blanca los deja fuera.
  const sens = [path.join(RAIZ, 'input', 'respaldo_sgsst_999.json'), path.join(RAIZ, 'output', 'Informe cliente.docx')];
  sens.forEach((f) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, 'SECRETO'); });
  try {
    const d = path.join(tmp(), 'site');
    const { archivos } = construir(d);
    assert.ok(!archivos.some((a) => /^(input|output|node_modules|tests|ejemplos)\//.test(a)));
    assert.ok(!archivos.some((a) => /respaldo_sgsst_|\.docx$/i.test(a)));
    const todo = []; (function rec(p) { for (const n of fs.readdirSync(p)) { const q = path.join(p, n); fs.statSync(q).isDirectory() ? rec(q) : todo.push(q); } })(d);
    assert.ok(!todo.some((f) => fs.readFileSync(f).includes('SECRETO') && !/\.min\.js$/.test(f)));
  } finally { sens.forEach((f) => fs.rmSync(f, { force: true })); }
});

test('el index.html del sitio solo referencia archivos que existen en el sitio', () => {
  const d = path.join(tmp(), 'site');
  construir(d);
  const html = fs.readFileSync(path.join(d, 'index.html'), 'utf8');
  const refs = [...html.matchAll(/(?:src|href)="([^"#?]+)"/g)].map((m) => m[1]).filter((r) => !/^(https?|data):/.test(r));
  assert.ok(refs.length > 5);
  for (const r of refs) assert.ok(fs.existsSync(path.join(d, r)), 'referencia rota: ' + r);
  assert.ok(!/https?:\/\/(cdn|unpkg|cdnjs)/.test(html), 'no debe cargar librerías externas');
});
