// Genera .docx de muestra en /tmp/muestras (uso manual: node tests/_muestras.js)
const fs = require('fs'), path = require('path');
const L = require('../src/logic.js'), R = require('../src/report.js');
fs.mkdirSync('/tmp/muestras', { recursive: true });
(async () => {
  for (const f of fs.readdirSync(path.join(__dirname, '..', 'ejemplos'))) {
    const { estado } = L.leerRespaldo(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'ejemplos', f))));
    const info = L.seleccionarTabla(estado.company), ev = L.evaluar(info.tabla, estado.answers);
    fs.writeFileSync('/tmp/muestras/' + f.replace('.json', '.docx'), await R.generarBuffer({ estado, evaluacion: ev, tablaInfo: info }));
  }
})();
