/* Gráficas del informe (Chart.js → PNG). Solo navegador. */
(function (root) {
  'use strict';
  const L = root.SGSST;

  function aBytes(canvas) {
    const b64 = canvas.toDataURL('image/png').split(',')[1];
    const bin = atob(b64); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { data: u, tipo: 'png', w: canvas.width, h: canvas.height };
  }

  function lienzo(w, h) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; return c;
  }

  function fondoBlanco() {
    return { id: 'fondo', beforeDraw(ch) { const x = ch.canvas.getContext('2d'); x.save(); x.globalCompositeOperation = 'destination-over'; x.fillStyle = '#fff'; x.fillRect(0, 0, ch.width, ch.height); x.restore(); } };
  }

  function generar(ev) {
    Chart.defaults.font.family = 'Arial, Helvetica, sans-serif';
    const etiquetas = L.CICLOS;
    const obtenido = etiquetas.map((c) => ev.ciclo[c].obtenido);
    const maximo = etiquetas.map((c) => ev.ciclo[c].max);

    const c1 = lienzo(1080, 540);
    const g1 = new Chart(c1, {
      type: 'bar',
      data: { labels: etiquetas, datasets: [
        { label: 'Puntaje obtenido (%)', data: obtenido, backgroundColor: '#10b981', borderRadius: 4 },
        { label: 'Puntaje máximo (%)', data: maximo, backgroundColor: '#cbd5e1', borderRadius: 4 }
      ] },
      options: {
        responsive: false, animation: false, devicePixelRatio: 1,
        layout: { padding: { top: 24 } },
        scales: { y: { beginAtZero: true, max: 70, ticks: { font: { size: 18 } }, grid: { color: '#e2e8f0' } }, x: { ticks: { font: { size: 20 } }, grid: { display: false } } },
        plugins: { legend: { position: 'top', labels: { font: { size: 20 }, boxWidth: 22 } } }
      },
      plugins: [fondoBlanco(), { id: 'valores', afterDatasetsDraw(ch) {
        const x = ch.ctx; x.save(); x.fillStyle = '#0f172a'; x.font = 'bold 18px Arial'; x.textAlign = 'center';
        ch.data.datasets.forEach((d, i) => ch.getDatasetMeta(i).data.forEach((b, k) => x.fillText(String(d.data[k]).replace('.', ','), b.x, b.y - 8)));
        x.restore(); } }]
    });
    const phva = aBytes(c1); g1.destroy();

    const k = ev.conteo;
    const datos = [k.cumple, k.noCumple, k.pendiente, k.noAplica];
    const nombres = ['Cumple', 'No cumple', 'Sin responder', 'No aplica'];
    const colores = ['#10b981', '#f43f5e', '#94a3b8', '#e2e8f0'];
    const c2 = lienzo(600, 500);
    const g2 = new Chart(c2, {
      type: 'doughnut',
      data: { labels: nombres.map((n, i) => `${n} (${datos[i]})`), datasets: [{ data: datos, backgroundColor: colores, borderColor: '#fff', borderWidth: 3 }] },
      options: { responsive: false, animation: false, devicePixelRatio: 1, cutout: '58%', plugins: { legend: { position: 'bottom', labels: { font: { size: 17 }, boxWidth: 20 } } } },
      plugins: [fondoBlanco(), { id: 'centro', afterDraw(ch) {
        const a = ch.chartArea; const x = ch.ctx; x.save(); x.textAlign = 'center'; x.fillStyle = '#0f172a';
        x.font = 'bold 40px Arial'; x.fillText(`${String(ev.puntaje).replace('.', ',')} %`, (a.left + a.right) / 2, (a.top + a.bottom) / 2 + 8);
        x.font = '17px Arial'; x.fillStyle = '#475569'; x.fillText('puntaje', (a.left + a.right) / 2, (a.top + a.bottom) / 2 + 34); x.restore(); } }]
    });
    const estado = aBytes(c2); g2.destroy();
    return { phva, estado };
  }

  root.Graficas = { generar };
}(typeof self !== 'undefined' ? self : this));
