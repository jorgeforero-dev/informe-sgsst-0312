/* Lógica de negocio — Resolución 0312 de 2019.
 * Sin dependencias del navegador: se usa igual en la página y en las pruebas (Node).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('../data/catalogo.js'));
  else root.SGSST = factory(root.CATALOGO_DATA);
}(typeof self !== 'undefined' ? self : this, function (DATA) {
  'use strict';

  const CICLOS = ['PLANEAR', 'HACER', 'VERIFICAR', 'ACTUAR'];
  const RIESGOS = ['I', 'II', 'III', 'IV', 'V'];
  const ESTADOS = ['Cumple', 'No cumple', 'No aplica'];

  const redondear = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

  /** Art. 7: tres estándares mínimos de las unidades de producción agropecuaria (≤ 10 trabajadores permanentes, riesgo I–III). */
  const OBLIGACIONES_ART7 = [
    'Identificar los peligros en los procesos productivos de la unidad, evaluar y valorar los riesgos y establecer los controles respectivos.',
    'Desarrollar actividades para prevenir accidentes de trabajo y enfermedades laborales.',
    'Proteger la seguridad y la salud de todas las personas que realizan actividades productivas en la unidad.'
  ];

  const pad2 = (n) => String(n).padStart(2, '0');

  /** Suma meses calendario a una fecha ISO (AAAA-MM-DD); si el día no existe en el mes destino, usa el último día. */
  function sumarMeses(iso, meses) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
    if (!m) return null;
    const y = +m[1], mo = +m[2] - 1, d = +m[3];
    const t = new Date(Date.UTC(y, mo, d));
    if (t.getUTCFullYear() !== y || t.getUTCMonth() !== mo || t.getUTCDate() !== d) return null;
    const total = mo + meses;
    const ny = y + Math.floor(total / 12);
    const nm = ((total % 12) + 12) % 12;
    const ultimo = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
    return `${ny}-${pad2(nm + 1)}-${pad2(Math.min(d, ultimo))}`;
  }

  /** Art. 28: plazo máximo para enviar a la ARL el reporte de avances, contado desde la fecha de la autoevaluación. */
  function plazoARL(puntaje, fechaAplicacion) {
    const v = valorar(puntaje);
    if (!v.plazoMeses) {
      return { aplica: false, meses: null, fechaLimite: null, texto: 'Nivel Aceptable: mantener las evidencias a disposición del Ministerio del Trabajo e incluir las mejoras en el Plan Anual de Trabajo. No se exige reporte de avances a la ARL por el nivel.' };
    }
    const limite = sumarMeses(fechaAplicacion, v.plazoMeses);
    const n = v.plazoMeses === 3 ? 'tres (3)' : 'seis (6)';
    return {
      aplica: true, meses: v.plazoMeses, fechaLimite: limite,
      texto: limite
        ? `Reporte de avances a la ARL a más tardar el ${limite.slice(8, 10)}/${limite.slice(5, 7)}/${limite.slice(0, 4)}, es decir, ${n} meses después de la autoevaluación.`
        : `Reporte de avances a la ARL en máximo ${n} meses después de la autoevaluación. Indique la fecha de aplicación para calcular la fecha límite.`
    };
  }

  /** Qué tabla de estándares corresponde (Arts. 3, 7, 8, 9, 15 y 16). */
  function seleccionarTabla({ trabajadores, riesgo, agropecuaria }) {
    const n = Number(trabajadores);
    if (!Number.isFinite(n) || n < 1) return { error: 'Indique el número de trabajadores (mínimo 1).' };
    if (!RIESGOS.includes(riesgo)) return { error: 'Seleccione la clase de riesgo (I a V).' };
    const bajo = ['I', 'II', 'III'].includes(riesgo);
    if (agropecuaria && n <= 10 && bajo) {
      return {
        tabla: null, articulo: 'Art. 7', alerta: true,
        descripcion: 'Unidad de producción agropecuaria con 10 o menos trabajadores permanentes, riesgo I, II o III: la Resolución 0312 exige tres estándares mínimos y no una tabla de ítems con puntaje. Por eso no se genera informe con valoración del Art. 28.',
        obligaciones: OBLIGACIONES_ART7.slice()
      };
    }
    if (n <= 10) {
      return bajo
        ? { tabla: '7', articulo: 'Art. 3', descripcion: DATA.tablas['7'].descripcion }
        : { tabla: '60', articulo: 'Art. 8', descripcion: 'Hasta 10 trabajadores en riesgo IV o V: aplica la tabla de más de 50 trabajadores.' };
    }
    if (n <= 50) {
      return bajo
        ? { tabla: '21', articulo: 'Art. 9', descripcion: DATA.tablas['21'].descripcion }
        : { tabla: '60', articulo: 'Art. 15', descripcion: 'De 11 a 50 trabajadores en riesgo IV o V: aplica la tabla de más de 50 trabajadores.' };
    }
    return { tabla: '60', articulo: 'Art. 16', descripcion: DATA.tablas['60'].descripcion };
  }

  /** Códigos aplicables a la tabla elegida. */
  function codigosAplicables(tabla) {
    if (tabla === '60') return new Set(DATA.items.map((i) => i.codigo));
    const t = DATA.tablas[tabla];
    const s = new Set();
    t.estandares.forEach((e) => e.codigos.forEach((c) => s.add(c)));
    return s;
  }

  /** Art. 28: valoración y acción normativa. */
  function valorar(puntaje) {
    if (puntaje < 60) {
      return {
        nivel: 'CRÍTICO', clave: 'critico', plan: true, plazoMeses: 3,
        accion: 'Realizar y tener a disposición del Ministerio del Trabajo un Plan de Mejoramiento de inmediato. Enviar a la ARL un reporte de avances en máximo tres (3) meses después de la autoevaluación. Seguimiento anual y plan de visita por parte del Ministerio del Trabajo.'
      };
    }
    if (puntaje <= 85) {
      return {
        nivel: 'MODERADAMENTE ACEPTABLE', clave: 'moderado', plan: true, plazoMeses: 6,
        accion: 'Realizar y tener a disposición del Ministerio del Trabajo un Plan de Mejoramiento. Enviar a la ARL un reporte de avances en máximo seis (6) meses después de la autoevaluación. Plan de visita por parte del Ministerio del Trabajo.'
      };
    }
    return {
      nivel: 'ACEPTABLE', clave: 'aceptable', plan: false, plazoMeses: null,
      accion: 'Mantener la calificación y las evidencias a disposición del Ministerio del Trabajo, e incluir en el Plan Anual de Trabajo las mejoras que se establezcan de acuerdo con la evaluación.'
    };
  }

  /** Evalúa respuestas contra la tabla aplicable. Ítem sin responder = 0 puntos (y se reporta). */
  function evaluar(tabla, respuestas) {
    const aplicables = codigosAplicables(tabla);
    const filas = [];
    const ciclo = {};
    CICLOS.forEach((c) => { ciclo[c] = { max: 0, obtenido: 0, items: 0 }; });
    const cont = { cumple: 0, noCumple: 0, noAplica: 0, pendiente: 0 };
    let total = 0;

    DATA.items.forEach((it) => {
      const aplica = aplicables.has(it.codigo);
      let estado;
      let puntos = 0;
      if (!aplica) {
        estado = 'No aplica'; puntos = it.peso; cont.noAplica++;
      } else {
        const r = respuestas && respuestas[it.codigo];
        if (r === 'Cumple') { estado = 'Cumple'; puntos = it.peso; cont.cumple++; }
        else if (r === 'No cumple') { estado = 'No cumple'; cont.noCumple++; }
        else { estado = 'Sin responder'; cont.pendiente++; }
      }
      ciclo[it.ciclo].max += it.peso;
      ciclo[it.ciclo].obtenido += puntos;
      ciclo[it.ciclo].items++;
      total += puntos;
      filas.push({ ...it, aplica, estado, puntos });
    });

    CICLOS.forEach((c) => { ciclo[c].max = redondear(ciclo[c].max); ciclo[c].obtenido = redondear(ciclo[c].obtenido); });
    const puntaje = redondear(total);
    return {
      tabla, filas, ciclo, conteo: cont, puntaje,
      aplicables: aplicables.size,
      completa: cont.pendiente === 0,
      valoracion: valorar(puntaje)
    };
  }

  /** Resumen por estándar (agrupa ítems de un mismo estándar). */
  function resumenPorEstandar(evaluacion) {
    const grupos = [];
    evaluacion.filas.forEach((f) => {
      let g = grupos.find((x) => x.estandar === f.estandar && x.grupo === f.grupo);
      if (!g) { g = { ciclo: f.ciclo, grupo: f.grupo, estandar: f.estandar, codigos: [], max: 0, obtenido: 0, items: 0, noCumple: 0, pendiente: 0, noAplica: 0 }; grupos.push(g); }
      g.codigos.push(f.codigo); g.max += f.peso; g.obtenido += f.puntos; g.items++;
      if (f.estado === 'No cumple') g.noCumple++;
      if (f.estado === 'Sin responder') g.pendiente++;
      if (f.estado === 'No aplica') g.noAplica++;
    });
    grupos.forEach((g) => { g.max = redondear(g.max); g.obtenido = redondear(g.obtenido); });
    return grupos;
  }

  const MAX_IMAGENES_POR_ITEM = 4;
  const RE_IMAGEN = /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+$/;

  /** Solo se aceptan imágenes PNG/JPEG incrustadas (data URL) con ancho y alto válidos. */
  function limpiarImagenes(lista, adv, codigo) {
    if (!Array.isArray(lista)) return [];
    const out = [];
    lista.forEach((im) => {
      if (out.length >= MAX_IMAGENES_POR_ITEM) return;
      const w = Number(im && im.w), h = Number(im && im.h);
      if (!im || typeof im.dataUrl !== 'string' || !RE_IMAGEN.test(im.dataUrl) || !(w > 0) || !(h > 0)) { adv.push(`Imagen descartada en ${codigo} (formato no válido).`); return; }
      out.push({ dataUrl: im.dataUrl, w: Math.round(w), h: Math.round(h), nombre: String(im.nombre || '').slice(0, 80) });
    });
    return out;
  }

  function limpiarLogo(l) {
    if (!l || typeof l.dataUrl !== 'string' || !RE_IMAGEN.test(l.dataUrl)) return null;
    const w = Number(l.w), h = Number(l.h);
    return w > 0 && h > 0 ? { dataUrl: l.dataUrl, w: Math.round(w), h: Math.round(h) } : null;
  }

  /** Lee un respaldo JSON (formato del sistema de autoevaluación). Devuelve {estado, advertencias}. */
  function leerRespaldo(obj) {
    const adv = [];
    if (!obj || typeof obj !== 'object') throw new Error('El archivo no es un respaldo válido.');
    const company = Object.assign({ razon: '', nit: '', anio: String(new Date().getFullYear()), fecha: '', trabajadores: '', riesgo: '', responsable: '', agropecuaria: false }, obj.company || {});
    const conocidos = new Set(DATA.items.map((i) => i.codigo));
    const answers = {};
    Object.entries(obj.answers || {}).forEach(([k, v]) => {
      if (!conocidos.has(k)) { adv.push(`Código desconocido en respuestas: ${k}`); return; }
      if (v === '' || v == null) return;
      if (!ESTADOS.includes(v)) { adv.push(`Valor no reconocido en ${k}: "${v}"`); return; }
      answers[k] = v;
    });
    const evidences = {};
    Object.entries(obj.evidences || {}).forEach(([k, v]) => { if (conocidos.has(k) && String(v || '').trim()) evidences[k] = String(v); });
    const plan = {};
    Object.entries(obj.plan || {}).forEach(([k, v]) => {
      if (!conocidos.has(k) || !v || typeof v !== 'object') return;
      const limpio = { estado: ['Pendiente', 'En proceso', 'Cerrado'].includes(v.estado) ? v.estado : 'Pendiente' };
      ['actividad', 'responsable', 'fecha', 'recursos', 'soporte'].forEach((c) => { limpio[c] = v[c] == null ? '' : String(v[c]); });
      limpio.imagenes = limpiarImagenes(v.imagenes, adv, k);
      plan[k] = limpio;
    });
    const lg = obj.logos || {};
    const logos = { consultora: limpiarLogo(lg.consultora), empresa: limpiarLogo(lg.empresa) };
    return { estado: { company, answers, evidences, plan }, logos, advertencias: adv };
  }

  /** Observaciones automáticas para el informe. */
  function observaciones(estado, evaluacion) {
    const o = [];
    const aplicables = evaluacion.filas.filter((f) => f.aplica);
    const sinEvidencia = aplicables.filter((f) => f.estado === 'Cumple' && !(estado.evidences[f.codigo] || '').trim()).length;
    if (evaluacion.conteo.pendiente > 0) {
      o.push(`Quedan ${evaluacion.conteo.pendiente} ítems sin responder, calificados con cero puntos. El resultado es provisional hasta completar la autoevaluación.`);
    }
    if (sinEvidencia > 0) {
      o.push(`${sinEvidencia} de ${evaluacion.conteo.cumple} ítems calificados «Cumple» no tienen evidencia registrada. Se recomienda consolidar y rotular los soportes (actas, registros, informes, matrices y certificados) por código de ítem, de modo que estén disponibles ante una verificación del Ministerio del Trabajo o de la ARL.`);
    }
    if (evaluacion.tabla !== '60') {
      o.push(`Para la tabla de ${evaluacion.tabla} estándares, los ítems de la Tabla de Valores que no aplican a la empresa se califican con el puntaje máximo (Art. 27).`);
    }
    if (evaluacion.valoracion.plan && evaluacion.conteo.noCumple === 0 && evaluacion.conteo.pendiente > 0) {
      o.push('El nivel obtenido exige Plan de Mejoramiento; se genera al calificar como «No cumple» los ítems que correspondan.');
    }
    if (evaluacion.valoracion.clave === 'aceptable' && evaluacion.conteo.noCumple > 0) {
      o.push('Aunque el nivel es Aceptable, los ítems «No cumple» deben incorporarse como mejoras en el Plan Anual de Trabajo.');
    }
    return o;
  }

  return { CICLOS, RIESGOS, ESTADOS, DATA, OBLIGACIONES_ART7, MAX_IMAGENES_POR_ITEM, redondear, sumarMeses, plazoARL, seleccionarTabla, codigosAplicables, valorar, evaluar, resumenPorEstandar, leerRespaldo, observaciones };
}));
