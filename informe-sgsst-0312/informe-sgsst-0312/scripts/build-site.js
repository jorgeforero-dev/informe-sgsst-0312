#!/usr/bin/env node
/* Construye la carpeta publicable (GitHub Pages) con una lista BLANCA de archivos.
 * Nada fuera de la lista se copia, así input/, output/, respaldos reales y .docx nunca se publican.
 * Uso: node scripts/build-site.js [carpeta_destino]   (por defecto: _site) */
'use strict';
const fs = require('node:fs');
const path = require('node:path');

const RAIZ = path.resolve(__dirname, '..');
const PERMITIDOS = ['index.html', 'src', 'data', 'vendor']; // 'ejemplos/' no hace falta: están embebidos en data/ejemplos.js
const PROHIBIDO = [/(^|\/)input(\/|$)/, /(^|\/)output(\/|$)/, /(^|\/)node_modules(\/|$)/, /(^|\/)respaldo_sgsst_/i, /\.docx$/i, /(^|\/)\.env/, /(^|\/)tests?(\/|$)/];

function copiar(origen, destino, rel, copiados) {
  const st = fs.statSync(origen);
  if (st.isDirectory()) {
    fs.mkdirSync(destino, { recursive: true });
    for (const n of fs.readdirSync(origen)) copiar(path.join(origen, n), path.join(destino, n), rel + '/' + n, copiados);
    return;
  }
  const r = rel.replace(/^\//, '');
  if (PROHIBIDO.some((re) => re.test(r))) throw new Error('Archivo privado o no publicable en la lista blanca: ' + r);
  fs.copyFileSync(origen, destino);
  copiados.push(r);
}

function construir(destino) {
  const dest = path.resolve(destino || path.join(RAIZ, '_site'));
  if (dest === RAIZ || RAIZ.startsWith(dest + path.sep)) throw new Error('Destino inválido: ' + dest);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const copiados = [];
  for (const p of PERMITIDOS) {
    const o = path.join(RAIZ, p);
    if (!fs.existsSync(o)) throw new Error('Falta el recurso requerido: ' + p);
    copiar(o, path.join(dest, p), p, copiados);
  }
  fs.writeFileSync(path.join(dest, '.nojekyll'), ''); // Pages sirve los archivos tal cual
  copiados.push('.nojekyll');
  return { destino: dest, archivos: copiados.sort() };
}

if (require.main === module) {
  const r = construir(process.argv[2]);
  console.log(`Sitio generado en ${r.destino} (${r.archivos.length} archivos)`);
}
module.exports = { construir, PERMITIDOS, PROHIBIDO };
