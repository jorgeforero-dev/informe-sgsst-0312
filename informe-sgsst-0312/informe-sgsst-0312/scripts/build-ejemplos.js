#!/usr/bin/env node
/* Genera data/ejemplos.js a partir de ejemplos/*.json para que los ejemplos funcionen
 * al abrir index.html con doble clic (file://), donde fetch() está bloqueado.
 * Uso: npm run build:ejemplos */
const fs = require('fs');
const path = require('path');
const dir = path.join(__dirname, '..', 'ejemplos');
const datos = {};
fs.readdirSync(dir).filter((f) => f.endsWith('.json')).sort().forEach((f) => {
  datos[f.replace(/\.json$/, '')] = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
});
const js = `/* GENERADO por scripts/build-ejemplos.js desde ejemplos/*.json — no editar a mano.
 * Datos ficticios de demostración; permiten usar los ejemplos sin servidor local. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.EJEMPLOS_DATA = factory();
}(typeof self !== 'undefined' ? self : this, function () {
  return ${JSON.stringify(datos, null, 2)};
}));
`;
fs.writeFileSync(path.join(__dirname, '..', 'data', 'ejemplos.js'), js);
console.log('data/ejemplos.js generado con', Object.keys(datos).length, 'ejemplos');
