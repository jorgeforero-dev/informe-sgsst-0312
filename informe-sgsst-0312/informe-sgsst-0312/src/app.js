/* Interfaz: estado, formularios, vista previa en vivo, borrador local y descargas.
 * Todo ocurre en el navegador; no se envía nada a ningún servidor. */
(function () {
  'use strict';
  const L = window.SGSST;
  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fechaCorta = (iso) => (/^\d{4}-\d{2}-\d{2}$/.test(iso || '') ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : '—');

  const estado = {
    company: { razon: '', nit: '', anio: String(new Date().getFullYear()), fecha: '', trabajadores: '', riesgo: '', responsable: '', agropecuaria: false },
    answers: {}, evidences: {}, plan: {}
  };
  const logos = { consultora: null, empresa: null };
  let tablaInfo = null, evaluacion = null, temporizador = null, versionRender = 0;
  let sucio = false; // hay cambios que no están en un respaldo ni en el borrador

  /* ---------- Cambios sin guardar ---------- */
  function tieneDatos() {
    const c = estado.company;
    return !!(c.razon || c.nit || c.responsable || c.trabajadores || Object.keys(estado.answers).length || Object.keys(estado.evidences).length ||
      Object.values(estado.plan).some((p) => p && (p.actividad || p.responsable || p.recursos || p.soporte || (p.imagenes || []).length)) || logos.consultora || logos.empresa);
  }
  function marcarCambio() { sucio = true; indicarSucio(); }
  function marcarGuardado() { sucio = false; indicarSucio(); }
  function indicarSucio() { $('sin-guardar').hidden = !(sucio && tieneDatos()); }
  window.addEventListener('beforeunload', (e) => {
    if (sucio && tieneDatos()) { e.preventDefault(); e.returnValue = ''; return ''; }
    return undefined;
  });

  /* ---------- Cálculo ---------- */
  function recalcular() {
    tablaInfo = L.seleccionarTabla(estado.company);
    evaluacion = tablaInfo.tabla ? L.evaluar(tablaInfo.tabla, estado.answers) : null;
  }

  function pintarResumen() {
    const box = $('tabla-info');
    if (tablaInfo.error) { box.className = 'tabla-info full warn'; box.textContent = tablaInfo.error; }
    else if (!tablaInfo.tabla) { box.className = 'tabla-info full warn'; box.innerHTML = `<b>${esc(tablaInfo.articulo)} · Unidad agropecuaria</b><br>${esc(tablaInfo.descripcion)}`; }
    else { box.className = 'tabla-info full ok'; box.innerHTML = `<b>Tabla de ${tablaInfo.tabla} estándares</b> · ${esc(tablaInfo.articulo)}<br>${esc(tablaInfo.descripcion)}${tablaInfo.tabla !== '60' ? '<br><em>Los ítems fuera de la tabla se califican «No aplica» (puntaje máximo, Art. 27).</em>' : ''}`; }

    const pill = $('k-nivel'); const arl = $('k-arl');
    if (!evaluacion) {
      $('k-puntaje').textContent = '—'; pill.textContent = '—'; pill.className = 'pill';
      $('k-tabla').textContent = tablaInfo.alerta ? '3 estándares (Art. 7)' : '—'; arl.textContent = '—'; arl.title = '';
      return;
    }
    $('k-puntaje').textContent = String(evaluacion.puntaje).replace('.', ',') + ' %';
    pill.textContent = evaluacion.valoracion.nivel; pill.className = 'pill ' + evaluacion.valoracion.clave;
    $('k-tabla').textContent = `${evaluacion.tabla} estándares`;
    const plazo = L.plazoARL(evaluacion.puntaje, estado.company.fecha);
    arl.textContent = !plazo.aplica ? 'No aplica' : (plazo.fechaLimite ? fechaCorta(plazo.fechaLimite) : 'Indique la fecha');
    arl.title = plazo.texto;
  }

  /* ---------- Formulario de empresa ---------- */
  const CAMPOS = { razon: 'emp-razon', nit: 'emp-nit', anio: 'emp-anio', fecha: 'emp-fecha', trabajadores: 'emp-trabajadores', riesgo: 'emp-riesgo', responsable: 'emp-responsable' };
  function hidratarEmpresa() {
    Object.entries(CAMPOS).forEach(([k, id]) => { $(id).value = estado.company[k] || ''; });
    $('emp-agro').checked = !!estado.company.agropecuaria;
  }
  Object.entries(CAMPOS).forEach(([k, id]) => {
    ['input', 'change'].forEach((ev) => $(id).addEventListener(ev, () => { estado.company[k] = $(id).value; marcarCambio(); cambioEmpresa(); }));
  });
  $('emp-agro').addEventListener('change', () => { estado.company.agropecuaria = $('emp-agro').checked; marcarCambio(); cambioEmpresa(); });

  let ultimaTabla = null;
  function cambioEmpresa() {
    recalcular();
    if (ultimaTabla !== (tablaInfo.tabla || tablaInfo.error || 'art7')) { ultimaTabla = tablaInfo.tabla || tablaInfo.error || 'art7'; pintarItems(); }
    pintarResumen(); pintarPlan(); programarVista();
  }

  /* ---------- Tabla de ítems ---------- */
  function pintarItems() {
    const tbody = $('items-body');
    const ciclo = $('f-ciclo').value; const q = $('f-buscar').value.trim().toLowerCase();
    const aplic = tablaInfo.tabla ? L.codigosAplicables(tablaInfo.tabla) : new Set();
    const filas = L.DATA.items.filter((i) => (!ciclo || i.ciclo === ciclo) && (!q || i.codigo.includes(q) || i.item.toLowerCase().includes(q)));
    tbody.innerHTML = filas.map((i) => {
      const aplica = aplic.has(i.codigo);
      if (!aplica) return `<tr class="na"><td class="cod">${i.codigo}</td><td>${esc(i.item)} <small>(${String(i.peso).replace('.', ',')} %)</small></td><td colspan="2"><em>${tablaInfo.tabla ? 'No aplica a esta tabla · puntaje máximo' : '—'}</em></td></tr>`;
      const v = estado.answers[i.codigo] || '';
      return `<tr data-c="${i.codigo}"><td class="cod">${i.codigo}</td><td>${esc(i.item)} <small>(${String(i.peso).replace('.', ',')} %)</small></td>
        <td><select data-r="${i.codigo}" class="sel ${v === 'Cumple' ? 'ok' : v === 'No cumple' ? 'mal' : ''}"><option value="">—</option><option ${v === 'Cumple' ? 'selected' : ''}>Cumple</option><option ${v === 'No cumple' ? 'selected' : ''}>No cumple</option></select></td>
        <td><input data-e="${i.codigo}" value="${esc(estado.evidences[i.codigo] || '')}" placeholder="Acta, registro…" /></td></tr>`;
    }).join('');
  }
  $('items-body').addEventListener('change', (e) => {
    const c = e.target.dataset.r; if (!c) return;
    if (e.target.value) estado.answers[c] = e.target.value; else delete estado.answers[c];
    e.target.className = 'sel ' + (e.target.value === 'Cumple' ? 'ok' : e.target.value === 'No cumple' ? 'mal' : '');
    marcarCambio(); cambioDatos();
  });
  $('items-body').addEventListener('input', (e) => {
    const c = e.target.dataset.e; if (!c) return;
    if (e.target.value.trim()) estado.evidences[c] = e.target.value; else delete estado.evidences[c];
    marcarCambio(); programarVista();
  });
  ['f-ciclo', 'f-buscar'].forEach((id) => $(id).addEventListener('input', pintarItems));
  function visibles() {
    const ciclo = $('f-ciclo').value; const q = $('f-buscar').value.trim().toLowerCase();
    const aplic = tablaInfo.tabla ? L.codigosAplicables(tablaInfo.tabla) : new Set();
    return L.DATA.items.filter((i) => aplic.has(i.codigo) && (!ciclo || i.ciclo === ciclo) && (!q || i.codigo.includes(q) || i.item.toLowerCase().includes(q)));
  }
  $('btn-todos').addEventListener('click', () => { visibles().forEach((i) => { estado.answers[i.codigo] = 'Cumple'; }); pintarItems(); marcarCambio(); cambioDatos(); });
  $('btn-limpiar').addEventListener('click', () => { visibles().forEach((i) => { delete estado.answers[i.codigo]; }); pintarItems(); marcarCambio(); cambioDatos(); });

  function cambioDatos() { recalcular(); pintarResumen(); pintarPlan(); programarVista(); }

  /* ---------- Imágenes (logos y evidencias) ---------- */
  function bytesDeDataUrl(dataUrl) {
    const bin = atob(dataUrl.split(',')[1]); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return u;
  }
  function cargarImagen(archivo) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(archivo); const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); res(img); };
      img.onerror = () => { URL.revokeObjectURL(url); rej(new Error('Imagen no válida')); };
      img.src = url;
    });
  }
  /** Reduce y rasteriza una imagen. Logos: PNG (conserva transparencia). Evidencias: JPEG sobre fondo blanco. */
  async function procesarImagen(archivo, { max, jpeg }) {
    const img = await cargarImagen(archivo);
    const nw = img.naturalWidth || 300, nh = img.naturalHeight || 100;
    const m = Math.min(1, max / Math.max(nw, nh));
    const w = Math.max(1, Math.round(nw * m)), h = Math.max(1, Math.round(nh * m));
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d');
    if (jpeg) { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); }
    x.drawImage(img, 0, 0, w, h);
    const dataUrl = jpeg ? c.toDataURL('image/jpeg', 0.8) : c.toDataURL('image/png');
    return { dataUrl, w, h, nombre: (archivo.name || '').slice(0, 80) };
  }
  function logoParaInforme(l) { return l ? { data: bytesDeDataUrl(l.dataUrl), tipo: 'png', w: l.w, h: l.h, dataUrl: l.dataUrl } : null; }

  ['consultora', 'empresa'].forEach((k) => {
    $('logo-' + k).addEventListener('change', async (e) => {
      const f = e.target.files[0]; e.target.value = ''; if (!f) return;
      try {
        const r = await procesarImagen(f, { max: 480, jpeg: false });
        logos[k] = logoParaInforme(r); pintarLogo(k); marcarCambio(); programarVista(true);
      } catch (err) { $('prev-' + k).textContent = 'No se pudo leer la imagen'; }
    });
  });
  function pintarLogo(k) { $('prev-' + k).innerHTML = logos[k] ? `<img src="${logos[k].dataUrl}" alt="Logo" />` : 'Sin logo'; }
  document.querySelectorAll('[data-quitar]').forEach((b) => b.addEventListener('click', () => { logos[b.dataset.quitar] = null; pintarLogo(b.dataset.quitar); marcarCambio(); programarVista(true); }));
  $('op-anexo').addEventListener('change', () => programarVista());

  /* ---------- Plan de mejoramiento ---------- */
  const planDe = (c) => { if (!estado.plan[c]) estado.plan[c] = { actividad: '', responsable: '', fecha: '', recursos: '', soporte: '', estado: 'Pendiente', imagenes: [] }; if (!estado.plan[c].imagenes) estado.plan[c].imagenes = []; return estado.plan[c]; };

  function pintarPlan(forzar) {
    const body = $('plan-body');
    const lista = evaluacion ? evaluacion.filas.filter((f) => f.estado === 'No cumple') : [];
    $('badge-plan').textContent = lista.length;
    if (!lista.length) { body.dataset.sig = ''; body.innerHTML = '<p class="hint">Se habilita para los ítems calificados «No cumple». Allí puedes adjuntar imágenes (capturas o fotos) que se incluyen en el Anexo C del informe.</p>'; return; }
    const sig = lista.map((f) => f.codigo).join(',');
    const escribiendo = document.activeElement && document.activeElement.dataset && document.activeElement.dataset.p && body.contains(document.activeElement);
    if (!forzar && escribiendo && body.dataset.sig === sig) return; // no pisar lo que se está escribiendo
    body.dataset.sig = sig;
    body.innerHTML = lista.map((f) => {
      const p = estado.plan[f.codigo] || {}; const imgs = p.imagenes || [];
      const campo = (k, rot, tipo) => `<label>${rot}<input ${tipo ? `type="${tipo}"` : ''} data-p="${f.codigo}|${k}" value="${esc(p[k] || '')}" /></label>`;
      const thumbs = imgs.map((im, i) => `<figure title="${esc(im.nombre)}"><img src="${im.dataUrl}" alt="Evidencia ${f.codigo}" /><button type="button" data-delimg="${f.codigo}|${i}" aria-label="Quitar imagen">×</button></figure>`).join('');
      const lleno = imgs.length >= L.MAX_IMAGENES_POR_ITEM;
      return `<div class="plan-item"><span><b>${f.codigo}</b> ${esc(f.item)}</span>${campo('actividad', 'Actividad concreta')}${campo('responsable', 'Responsable')}${campo('fecha', 'Fecha límite', 'date')}${campo('recursos', 'Recursos administrativos y financieros')}${campo('soporte', 'Soporte de efectividad')}
        <div class="plan-img"><div class="row wrap"><label class="btn ghost small" style="${lleno ? 'opacity:.5;pointer-events:none' : ''}">Adjuntar imágenes (opcional)<input type="file" accept="image/png,image/jpeg,image/webp,image/*" multiple hidden data-img="${f.codigo}" /></label><small class="hint">${imgs.length}/${L.MAX_IMAGENES_POR_ITEM} · van al Anexo C</small></div><div class="thumbs">${thumbs}</div></div></div>`;
    }).join('');
  }
  $('plan-body').addEventListener('input', (e) => {
    const d = e.target.dataset.p; if (!d) return;
    const [c, k] = d.split('|'); planDe(c)[k] = e.target.value; marcarCambio(); programarVista();
  });
  $('plan-body').addEventListener('change', async (e) => {
    const c = e.target.dataset.img; if (!c) return;
    const archivos = [...e.target.files]; e.target.value = '';
    const p = planDe(c);
    for (const f of archivos) {
      if (p.imagenes.length >= L.MAX_IMAGENES_POR_ITEM) break;
      try { p.imagenes.push(await procesarImagen(f, { max: 1000, jpeg: true })); } catch (err) { mostrarAvisos([`No se pudo leer la imagen «${f.name}».`]); }
    }
    marcarCambio(); pintarPlan(true); programarVista();
  });
  $('plan-body').addEventListener('click', (e) => {
    const b = e.target.closest('[data-delimg]'); if (!b) return;
    const [c, i] = b.dataset.delimg.split('|'); planDe(c).imagenes.splice(Number(i), 1);
    marcarCambio(); pintarPlan(true); programarVista();
  });

  /* ---------- Respaldo (JSON) ---------- */
  function objetoRespaldo() {
    const lg = (l) => (l ? { dataUrl: l.dataUrl, w: l.w, h: l.h } : null);
    return { version: 2, company: estado.company, answers: estado.answers, evidences: estado.evidences, plan: estado.plan, logos: { consultora: lg(logos.consultora), empresa: lg(logos.empresa) } };
  }
  function mostrarAvisos(lista) {
    const a = $('avisos'); if (!lista.length) { a.hidden = true; return; }
    a.hidden = false; a.innerHTML = '<b>Avisos:</b><ul>' + lista.map((x) => `<li>${esc(x)}</li>`).join('') + '</ul>';
  }
  function cargarObjeto(obj) {
    const r = L.leerRespaldo(obj);
    estado.company = r.estado.company; estado.answers = r.estado.answers; estado.evidences = r.estado.evidences; estado.plan = r.estado.plan;
    logos.consultora = logoParaInforme(r.logos.consultora); logos.empresa = logoParaInforme(r.logos.empresa);
    hidratarEmpresa(); pintarLogo('consultora'); pintarLogo('empresa'); mostrarAvisos(r.advertencias);
    $('card-plan').open = false; recalcular(); ultimaTabla = tablaInfo.tabla || tablaInfo.error || 'art7';
    pintarItems(); pintarResumen(); pintarPlan(true); programarVista(true); marcarGuardado();
  }
  function leerArchivo(f) {
    if (!f) return;
    if (sucio && tieneDatos() && !confirm('Tienes cambios sin respaldar. ¿Reemplazarlos con el archivo que vas a cargar?')) return;
    const rd = new FileReader();
    rd.onload = () => { try { cargarObjeto(JSON.parse(rd.result)); } catch (e) { mostrarAvisos(['No se pudo leer el archivo: ' + e.message]); } };
    rd.readAsText(f);
  }
  $('file-json').addEventListener('change', (e) => { leerArchivo(e.target.files[0]); e.target.value = ''; });
  const drop = $('drop');
  ['dragover', 'dragenter'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); }));
  drop.addEventListener('drop', (e) => leerArchivo(e.dataTransfer.files[0]));

  // Los ejemplos están embebidos en data/ejemplos.js: funcionan al abrir index.html con doble clic (file://).
  document.querySelectorAll('[data-demo]').forEach((b) => b.addEventListener('click', () => {
    const ej = window.EJEMPLOS_DATA && window.EJEMPLOS_DATA[b.dataset.demo];
    if (!ej) { mostrarAvisos(['Ejemplo no disponible.']); return; }
    if (sucio && tieneDatos() && !confirm('Tienes cambios sin respaldar. ¿Reemplazarlos con el ejemplo?')) return;
    cargarObjeto(JSON.parse(JSON.stringify(ej)));
  }));

  function descargar(blob, nombre) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
  }
  const limpio = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9 ._-]/g, '').trim().replace(/\s+/g, ' ').slice(0, 60);
  function nombreBase() { return `Informe Autoevaluacion SG-SST ${limpio(estado.company.anio)} ${limpio(estado.company.razon)}`.trim(); }

  $('btn-json').addEventListener('click', () => {
    descargar(new Blob([JSON.stringify(objetoRespaldo(), null, 2)], { type: 'application/json' }), `respaldo_sgsst_${limpio(estado.company.nit) || 'empresa'}.json`);
    marcarGuardado();
  });

  /* ---------- Borrador local (opcional, solo en este navegador) ---------- */
  const CLAVE_BORRADOR = 'sgsst0312.borrador.v1';
  function leerBorradorBruto() { try { return JSON.parse(localStorage.getItem(CLAVE_BORRADOR) || 'null'); } catch (e) { return null; } }
  function pintarBorrador() {
    const b = leerBorradorBruto(); const info = $('borrador-info'); const banner = $('borrador-banner');
    $('btn-restaurar-borrador').disabled = !b; $('btn-borrar-borrador').disabled = !b;
    const cuando = b && b.guardado ? new Date(b.guardado).toLocaleString('es-CO') : '';
    info.textContent = b ? `Borrador guardado el ${cuando}. Solo existe en este navegador.` : 'Opcional. El borrador se guarda únicamente en este navegador (no se envía a ningún servidor). En equipos compartidos, mejor descarga el respaldo y borra el borrador.';
    return { b, cuando, banner };
  }
  function ofrecerBorrador() {
    const { b, cuando, banner } = pintarBorrador();
    if (!b) { banner.hidden = true; return; }
    banner.hidden = false;
    banner.innerHTML = `<b>Hay un borrador guardado (${esc(cuando)}).</b><button class="btn ghost small" id="bn-restaurar">Restaurar</button><button class="btn link small" id="bn-descartar">Ocultar</button>`;
    $('bn-restaurar').addEventListener('click', () => { restaurarBorrador(); });
    $('bn-descartar').addEventListener('click', () => { banner.hidden = true; });
  }
  function guardarBorrador() {
    const base = objetoRespaldo();
    const intentos = [{ ...base }, { ...base, logos: { consultora: null, empresa: null }, plan: Object.fromEntries(Object.entries(base.plan).map(([k, v]) => [k, { ...v, imagenes: [] }])) }];
    for (let i = 0; i < intentos.length; i++) {
      try {
        localStorage.setItem(CLAVE_BORRADOR, JSON.stringify({ ...intentos[i], guardado: new Date().toISOString() }));
        marcarGuardado(); pintarBorrador();
        mostrarAvisos(i === 0 ? [] : ['El borrador se guardó sin logos ni imágenes: superan el espacio permitido por el navegador. Descarga el respaldo para conservarlos.']);
        $('borrador-banner').hidden = true;
        return;
      } catch (e) { /* cuota excedida o almacenamiento bloqueado: reintenta más liviano */ }
    }
    mostrarAvisos(['No se pudo guardar el borrador (almacenamiento bloqueado o lleno). Descarga el respaldo JSON.']);
  }
  function restaurarBorrador() {
    const b = leerBorradorBruto(); if (!b) { mostrarAvisos(['No hay borrador guardado.']); return; }
    if (sucio && tieneDatos() && !confirm('Tienes cambios sin respaldar. ¿Reemplazarlos con el borrador?')) return;
    cargarObjeto(b); $('borrador-banner').hidden = true;
  }
  function borrarBorrador() {
    if (!confirm('¿Borrar el borrador guardado en este navegador?')) return;
    try { localStorage.removeItem(CLAVE_BORRADOR); } catch (e) { /* nada */ }
    pintarBorrador(); $('borrador-banner').hidden = true;
  }
  $('btn-guardar-borrador').addEventListener('click', guardarBorrador);
  $('btn-restaurar-borrador').addEventListener('click', restaurarBorrador);
  $('btn-borrar-borrador').addEventListener('click', borrarBorrador);

  /* ---------- Vista previa y descarga ---------- */
  function modelo() {
    return { estado, evaluacion, tablaInfo, charts: window.Graficas.generar(evaluacion), logos, opciones: { anexo: $('op-anexo').checked } };
  }
  function programarVista(ya) { clearTimeout(temporizador); temporizador = setTimeout(renderVista, ya ? 30 : 450); }
  async function renderVista() {
    const msg = $('estado-prev'); const cont = $('preview');
    if (!evaluacion) {
      cont.innerHTML = ''; msg.hidden = false; $('btn-docx').disabled = true;
      if (tablaInfo.alerta) {
        msg.innerHTML = `<div class="alerta-art7"><h3>${esc(tablaInfo.articulo)} · Unidad de producción agropecuaria</h3><p>${esc(tablaInfo.descripcion)}</p><b>Los tres estándares mínimos exigidos:</b><ol>${tablaInfo.obligaciones.map((o) => `<li>${esc(o)}</li>`).join('')}</ol></div>`;
      } else { msg.textContent = tablaInfo.error || ''; }
      return;
    }
    $('btn-docx').disabled = false; msg.hidden = true;
    const mi = ++versionRender;
    try {
      const blob = await window.Informe.generarBlob(modelo());
      if (mi !== versionRender) return;
      const tmp = document.createElement('div');
      await window.docx.renderAsync(blob, tmp, null, { className: 'docx', inWrapper: true, ignoreWidth: false, ignoreHeight: false, breakPages: true, renderHeaders: true, renderFooters: true });
      if (mi !== versionRender) return;
      cont.replaceChildren(...tmp.childNodes);
    } catch (e) { console.error(e); msg.hidden = false; msg.textContent = 'No se pudo generar la vista previa: ' + e.message; }
  }
  $('btn-docx').addEventListener('click', async () => {
    if (!evaluacion) return;
    descargar(await window.Informe.generarBlob(modelo()), nombreBase() + '.docx');
  });

  /* ---------- Inicio ---------- */
  recalcular(); hidratarEmpresa(); ultimaTabla = tablaInfo.tabla || tablaInfo.error || 'art7';
  pintarItems(); pintarResumen(); pintarPlan(true); programarVista(true); ofrecerBorrador(); marcarGuardado();
}());
