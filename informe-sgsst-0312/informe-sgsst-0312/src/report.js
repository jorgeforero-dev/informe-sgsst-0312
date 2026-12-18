/* Generador del informe Word (.docx). Usa la librería `docx` (global en el navegador, require en Node). */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory(require('docx'), require('./logic.js'), require('jszip'));
  else root.Informe = factory(root.DocxLib, root.SGSST, root.JSZip);
}(typeof self !== 'undefined' ? self : this, function (docx, L, JSZip) {
  'use strict';
  const {
    Document, Paragraph, TextRun, Table, TableRow, TableCell, ImageRun, AlignmentType, WidthType,
    BorderStyle, ShadingType, HeadingLevel, Footer, Header, PageNumber, PageOrientation, VerticalAlign
  } = docx;

  const F = 'Arial';
  const COLORES = { critico: 'B91C1C', moderado: 'B45309', aceptable: '047857' };
  const sin = { style: BorderStyle.NONE, size: 0, color: 'FFFFFF' };
  const fino = { style: BorderStyle.SINGLE, size: 4, color: 'CBD5E1' };
  const bordes = { top: fino, bottom: fino, left: fino, right: fino };

  const nf = (n) => String(n).replace('.', ',');
  const fechaLarga = (iso) => {
    if (!iso) return '—';
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
    return m ? `${m[3]}/${m[2]}/${m[1]}` : iso;
  };

  const run = (t, o = {}) => new TextRun({ text: String(t), font: F, size: o.size || 22, bold: o.bold, italics: o.it, color: o.color });
  const p = (t, o = {}) => new Paragraph({ alignment: o.al, spacing: { after: o.after == null ? 120 : o.after, line: 276 }, keepNext: o.keepNext, children: [run(t, o)] });
  const h1 = (t) => new Paragraph({ heading: HeadingLevel.HEADING_1, children: [new TextRun({ text: t })] });

  const celda = (t, w, o = {}) => new TableCell({
    width: { size: w, type: WidthType.DXA }, borders: bordes, verticalAlign: VerticalAlign.CENTER,
    columnSpan: o.span,
    margins: { top: 60, bottom: 60, left: 90, right: 90 },
    shading: o.fill ? { fill: o.fill, type: ShadingType.CLEAR, color: 'auto' } : undefined,
    children: [new Paragraph({ alignment: o.al || AlignmentType.LEFT, children: [run(t, { size: o.size || 19, bold: o.bold, color: o.color })] })]
  });
  const th = (t, w, size) => celda(t, w, { bold: true, fill: '1E293B', color: 'FFFFFF', al: AlignmentType.CENTER, size: size || 18 });

  function imagen(dato, w, h, nombre) {
    return new ImageRun({ type: dato.tipo || 'png', data: dato.data, transformation: { width: w, height: h }, altText: { title: nombre, description: nombre, name: nombre } });
  }

  /** Escala una imagen a una caja máxima conservando proporción (nunca la amplía). */
  function ajustar(img, maxW, maxH) {
    const r = Math.min(maxW / img.w, maxH / img.h, 1);
    return { w: Math.max(1, Math.round(img.w * r)), h: Math.max(1, Math.round(img.h * r)) };
  }

  /** Área útil en píxeles a 96 dpi (Carta, márgenes de 1″ laterales): 9360 DXA = 6,5″ = 624 px. */
  const LIMITES = { anchoUtilPx: 624, fotoMaxW: 460, fotoMaxH: 330, graficaMaxW: 540 };

  function dataUrlABytes(dataUrl) {
    const m = /^data:image\/(png|jpeg);base64,(.+)$/.exec(dataUrl || '');
    if (!m) return null;
    const bin = atob(m[2]); const u = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
    return { data: u, tipo: m[1] === 'jpeg' ? 'jpg' : 'png' };
  }

  function encabezado(logos) {
    const lc = logos && logos.consultora; const le = logos && logos.empresa;
    if (!lc && !le) return new Header({ children: [new Paragraph({ children: [] })] });
    const cel = (logo, al) => new TableCell({
      width: { size: 4680, type: WidthType.DXA }, borders: { top: sin, bottom: sin, left: sin, right: sin },
      verticalAlign: VerticalAlign.CENTER,
      children: [new Paragraph({ alignment: al, children: logo ? [imagen(logo, ...Object.values(ajustar(logo, 150, 52)), 'Logo')] : [] })]
    });
    return new Header({
      children: [new Table({
        width: { size: 9360, type: WidthType.DXA }, columnWidths: [4680, 4680],
        rows: [new TableRow({ cantSplit: true, children: [cel(lc, AlignmentType.LEFT), cel(le, AlignmentType.RIGHT)] })]
      })]
    });
  }

  function tarjetas(ev) {
    const col = COLORES[ev.valoracion.clave];
    const k = (grande, pequeno, color, size) => new TableCell({
      width: { size: 2340, type: WidthType.DXA }, borders: bordes, verticalAlign: VerticalAlign.CENTER,
      margins: { top: 120, bottom: 120, left: 80, right: 80 },
      shading: { fill: 'F8FAFC', type: ShadingType.CLEAR, color: 'auto' },
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, children: [run(grande, { size: size || 34, bold: true, color })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [run(pequeno, { size: 16, color: '475569' })] })
      ]
    });
    const c = ev.conteo;
    return new Table({
      width: { size: 9360, type: WidthType.DXA }, columnWidths: [2340, 2340, 2340, 2340],
      rows: [new TableRow({ cantSplit: true,
        children: [
          k(`${nf(ev.puntaje)} %`, 'Puntaje total', col),
          k(ev.valoracion.nivel, 'Nivel de valoración (Art. 28)', col, ev.valoracion.nivel.length > 12 ? 20 : 30),
          k(`${c.cumple} / ${ev.aplicables}`, 'Estándares aplicables que cumplen', '0F172A'),
          k(String(c.noCumple + c.pendiente), 'Ítems por mejorar o sin responder', c.noCumple + c.pendiente ? 'B91C1C' : '047857')
        ]
      })]
    });
  }

  function tablaPhva(ev) {
    const w = [2400, 1600, 1600, 1900, 1860];
    const filas = L.CICLOS.map((c) => {
      const x = ev.ciclo[c];
      const pct = x.max ? Math.round((x.obtenido / x.max) * 1000) / 10 : 0;
      return new TableRow({ cantSplit: true, children: [celda(c, w[0], { bold: true }), celda(x.items, w[1], { al: AlignmentType.CENTER }), celda(nf(x.max), w[2], { al: AlignmentType.CENTER }), celda(nf(x.obtenido), w[3], { al: AlignmentType.CENTER }), celda(`${nf(pct)} %`, w[4], { al: AlignmentType.CENTER })] });
    });
    const tot = (t, i, al) => celda(t, w[i], { bold: true, fill: 'F1F5F9', al });
    filas.push(new TableRow({ cantSplit: true, children: [tot('TOTAL', 0), tot(60, 1, AlignmentType.CENTER), tot(100, 2, AlignmentType.CENTER), tot(nf(ev.puntaje), 3, AlignmentType.CENTER), tot(`${nf(ev.puntaje)} %`, 4, AlignmentType.CENTER)] }));
    return new Table({
      width: { size: 9360, type: WidthType.DXA }, columnWidths: w,
      rows: [new TableRow({ cantSplit: true, tableHeader: true, children: [th('Ciclo PHVA', w[0]), th('N.º de ítems', w[1]), th('Máximo (%)', w[2]), th('Obtenido (%)', w[3]), th('Cumplimiento', w[4])] }), ...filas]
    });
  }

  function tablaEstandares(ev) {
    const w = [1250, 4410, 700, 1500, 1500];
    const grupos = L.resumenPorEstandar(ev);
    const filas = grupos.map((g) => {
      const rango = g.codigos.length > 1 ? `${g.codigos[0]}–${g.codigos[g.codigos.length - 1]}` : g.codigos[0];
      const ok = g.obtenido === g.max;
      const nota = g.noAplica === g.items ? 'No aplica' : `${nf(g.obtenido)} / ${nf(g.max)}`;
      return new TableRow({ cantSplit: true,
        children: [
          celda(g.ciclo, w[0], { size: 16 }),
          celda(`${g.estandar} (${rango})`, w[1], { size: 16 }),
          celda(g.items, w[2], { size: 16, al: AlignmentType.CENTER }),
          celda(nf(g.max), w[3], { size: 16, al: AlignmentType.CENTER }),
          celda(nota, w[4], { size: 16, al: AlignmentType.CENTER, bold: true, color: g.noAplica === g.items ? '64748B' : (ok ? '047857' : 'B91C1C') })
        ]
      });
    });
    return new Table({
      width: { size: 9360, type: WidthType.DXA }, columnWidths: w,
      rows: [new TableRow({ cantSplit: true, tableHeader: true, children: [th('Ciclo', w[0], 16), th('Estándar', w[1], 16), th('Ítems', w[2], 16), th('Peso (%)', w[3], 16), th('Resultado', w[4], 16)] }), ...filas]
    });
  }

  function anexoItems(ev, estado) {
    const w = [800, 3560, 700, 1500, 2800];
    const filas = ev.filas.map((f) => new TableRow({ cantSplit: true,
      cantSplit: true,
      children: [
        celda(f.codigo, w[0], { size: 15, bold: true }),
        celda(f.item, w[1], { size: 15 }),
        celda(nf(f.peso), w[2], { size: 15, al: AlignmentType.CENTER }),
        celda(f.estado, w[3], { size: 15, al: AlignmentType.CENTER, bold: true, color: f.estado === 'Cumple' ? '047857' : (f.estado === 'No cumple' ? 'B91C1C' : '64748B') }),
        celda(estado.evidences[f.codigo] || '', w[4], { size: 15 })
      ]
    }));
    return new Table({
      width: { size: 9360, type: WidthType.DXA }, columnWidths: w,
      rows: [new TableRow({ cantSplit: true, tableHeader: true, children: [th('Código', w[0], 16), th('Ítem', w[1], 16), th('Peso', w[2], 16), th('Calificación', w[3], 16), th('Evidencia / observaciones', w[4], 16)] }), ...filas]
    });
  }

  function tablaPlan(ev, estado) {
    // Contenido mínimo del Plan de Mejoramiento (Art. 28): actividades, responsables, plazos, recursos y soportes de efectividad.
    const w = [850, 2600, 2900, 1900, 1300, 1700, 1700];
    const hs = ['Código', 'Ítem', 'Actividad concreta', 'Responsable', 'Fecha límite', 'Recursos', 'Soporte de efectividad'];
    const filas = ev.filas.filter((f) => f.estado === 'No cumple' || f.estado === 'Sin responder').map((f) => {
      const pl = estado.plan[f.codigo] || {};
      return new TableRow({ cantSplit: true,
        children: [
          celda(f.codigo, w[0], { size: 16, bold: true }),
          celda(f.item + (f.estado === 'Sin responder' ? ' (sin responder)' : ''), w[1], { size: 16 }),
          celda(pl.actividad || '', w[2], { size: 16 }),
          celda(pl.responsable || '', w[3], { size: 16 }),
          celda(fechaLarga(pl.fecha || '').replace('—', ''), w[4], { size: 16 }),
          celda(pl.recursos || '', w[5], { size: 16 }),
          celda(pl.soporte || '', w[6], { size: 16 })
        ]
      });
    });
    if (!filas.length) return null;
    return new Table({
      width: { size: 13000, type: WidthType.DXA }, columnWidths: w,
      rows: [new TableRow({ cantSplit: true, tableHeader: true, children: hs.map((t, i) => th(t, w[i], 16)) }), ...filas]
    });
  }

  /** Párrafos del anexo de evidencias: por ítem «No cumple», sus imágenes con pie de foto. */
  function anexoEvidencias(ev, estado) {
    const out = [];
    ev.filas.filter((f) => f.estado === 'No cumple').forEach((f) => {
      const imgs = ((estado.plan[f.codigo] || {}).imagenes || []).map((im) => ({ im, b: dataUrlABytes(im.dataUrl) })).filter((x) => x.b);
      if (!imgs.length) return;
      out.push(new Paragraph({ keepNext: true, spacing: { before: 200, after: 80 }, children: [run(`${f.codigo} · `, { bold: true, color: 'B91C1C' }), run(f.item, { bold: true })] }));
      imgs.forEach(({ im, b }, k) => {
        const t = ajustar({ w: im.w, h: im.h }, LIMITES.fotoMaxW, LIMITES.fotoMaxH);
        out.push(new Paragraph({ alignment: AlignmentType.CENTER, keepNext: true, keepLines: true, spacing: { before: 60, after: 40 }, children: [imagen({ data: b.data, tipo: b.tipo }, t.w, t.h, `Evidencia ${f.codigo}`)] }));
        out.push(p(`Figura ${f.codigo}-${k + 1}${im.nombre ? ` · ${im.nombre}` : ''}`, { size: 16, al: AlignmentType.CENTER, color: '64748B', it: true, after: 140 }));
      });
    });
    return out;
  }

  function firmas(c) {
    const cel = (a, b) => new TableCell({
      width: { size: 4680, type: WidthType.DXA }, borders: { top: sin, bottom: sin, left: sin, right: sin }, margins: { top: 900, left: 200, right: 200, bottom: 0 },
      children: [
        new Paragraph({ alignment: AlignmentType.CENTER, border: { top: { style: BorderStyle.SINGLE, size: 6, color: '1E293B', space: 4 } }, children: [run(a, { size: 20, bold: true })] }),
        new Paragraph({ alignment: AlignmentType.CENTER, children: [run(b, { size: 18, color: '64748B' })] })
      ]
    });
    return new Table({
      width: { size: 9360, type: WidthType.DXA }, columnWidths: [4680, 4680],
      rows: [new TableRow({ cantSplit: true, children: [cel('Firma del Empleador / Representante Legal', 'Nombre y cédula'), cel('Firma del Responsable del SG-SST', `${c.responsable || 'Nombre'} · Licencia SST`)] })]
    });
  }

  /**
   * model = { estado, evaluacion, tablaInfo, charts:{phva,estado}, logos:{consultora,empresa}, opciones:{anexo:boolean}, consultora:string }
   * charts / logos: { data: Uint8Array, tipo: 'png'|'jpg', w, h }
   */
  function construir(model) {
    const { estado, evaluacion: ev, tablaInfo, charts = {}, logos = {}, opciones = {} } = model;
    const c = estado.company;
    const hdr = encabezado(logos);
    const col = COLORES[ev.valoracion.clave];
    const plazo = L.plazoARL(ev.puntaje, c.fecha);

    const principal = [
      new Paragraph({ spacing: { after: 40 }, children: [run('Informe de Autoevaluación de Estándares Mínimos del SG-SST', { size: 34, bold: true, color: '0F172A' })] }),
      p(`Resolución 0312 de 2019 · Ministerio del Trabajo de Colombia · Tabla de ${ev.tabla} estándares`, { color: '475569', size: 20 }),

      h1('1. Datos de la empresa'),
      (function () {
        const w = [2400, 2280, 2400, 2280];
        const f = (a, b, c2, d) => new TableRow({ cantSplit: true, children: [celda(a, w[0], { bold: true, fill: 'F1F5F9' }), celda(b || '—', w[1]), celda(c2, w[2], { bold: true, fill: 'F1F5F9' }), celda(d || '—', w[3])] });
        return new Table({
          width: { size: 9360, type: WidthType.DXA }, columnWidths: w,
          rows: [
            f('Razón social', c.razon, 'NIT', c.nit),
            f('Año evaluado', c.anio, 'Fecha de aplicación', fechaLarga(c.fecha)),
            f('N.º de trabajadores', c.trabajadores, 'Clase de riesgo', c.riesgo ? `Riesgo ${c.riesgo}` : ''),
            f('Responsable del SG-SST', c.responsable, 'Tabla aplicable', `${ev.tabla} estándares (${tablaInfo.articulo})`)
          ]
        });
      }()),
      p('', { after: 60 }),
      p(`Conforme a la Resolución 0312 de 2019 (${tablaInfo.articulo}), le corresponde la tabla de ${ev.tabla} estándares: ${tablaInfo.descripcion.charAt(0).toLowerCase() + tablaInfo.descripcion.slice(1)}${/[.]$/.test(tablaInfo.descripcion) ? '' : '.'}`),

      h1('2. Resultado general'),
      tarjetas(ev),
      p('', { after: 60 }),
      p(ev.completa
        ? `La autoevaluación arroja un puntaje total de ${nf(ev.puntaje)} %, que corresponde a la valoración ${ev.valoracion.nivel} según el Artículo 28 de la Resolución 0312 de 2019.`
        : `La autoevaluación, con ${ev.conteo.pendiente} ítems aún sin responder, arroja un puntaje provisional de ${nf(ev.puntaje)} %, que corresponde a la valoración ${ev.valoracion.nivel} según el Artículo 28 de la Resolución 0312 de 2019.`),

      h1('3. Resultados por ciclo PHVA'),
      tablaPhva(ev),
      p('', { after: 60 })
    ];
    if (charts.phva) {
      principal.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, keepNext: true, children: [imagen(charts.phva, 540, 270, 'Gráfica PHVA')] }));
      principal.push(p('Figura 1. Puntaje obtenido frente al máximo por ciclo PHVA.', { size: 17, al: AlignmentType.CENTER, color: '64748B', it: true }));
    }
    if (charts.estado) {
      principal.push(new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 60 }, keepNext: true, children: [imagen(charts.estado, 300, 250, 'Estado de los estándares')] }));
      principal.push(p('Figura 2. Estado de los ítems de la autoevaluación.', { size: 17, al: AlignmentType.CENTER, color: '64748B', it: true }));
    }

    principal.push(
      h1('4. Detalle por estándar'),
      tablaEstandares(ev),

      h1('5. Acción normativa (Artículo 28)'),
      new Paragraph({ spacing: { after: 120, line: 276 }, border: { left: { style: BorderStyle.SINGLE, size: 24, color: col, space: 8 } }, indent: { left: 160 }, children: [run(`${ev.valoracion.nivel}: `, { bold: true, color: col }), run(ev.valoracion.accion)] }),
      new Paragraph({ spacing: { after: 120, line: 276 }, shading: { type: ShadingType.CLEAR, fill: 'F1F5F9', color: 'auto' }, indent: { left: 120, right: 120 }, keepLines: true, children: [run('Plazo de reporte a la ARL: ', { bold: true }), run(plazo.texto)] }),
      p('Escala del Artículo 28: menos de 60 % es Crítico; de 60 % a 85 % es Moderadamente aceptable; más de 85 % es Aceptable.', { size: 19, color: '475569' }),
      p('El Plan de Mejoramiento se presenta a la ARL por correo electrónico o en documento físico, y su avance se informa cada año en julio. La autoevaluación se aplica cada diciembre y el plan de mejora se incorpora al Plan Anual de Trabajo del año siguiente (Art. 26).', { size: 19, color: '475569' }),

      h1('6. Observaciones y recomendaciones')
    );
    const obs = L.observaciones(estado, ev);
    if (!obs.length) obs.push('No se registran observaciones adicionales a la autoevaluación.');
    obs.forEach((t) => principal.push(new Paragraph({ numbering: { reference: 'vinetas', level: 0 }, spacing: { after: 100, line: 276 }, children: [run(t)] })));
    principal.push(p('', { after: 120 }), firmas(c));

    const secciones = [{
      properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1500, bottom: 1200, left: 1440, right: 1440, header: 500 } } },
      headers: { default: hdr }, footers: { default: pie(c) }, children: principal
    }];

    if (opciones.anexo !== false) {
      secciones.push({
        properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1500, bottom: 1200, left: 1440, right: 1440, header: 500 } } },
        headers: { default: hdr }, footers: { default: pie(c) },
        children: [h1('Anexo A. Detalle por ítem'), p('Calificación de cada ítem de la Tabla de Valores (Art. 27) y evidencia registrada.', { size: 19, color: '475569' }), anexoItems(ev, estado)]
      });
    }

    const plan = tablaPlan(ev, estado);
    if (plan) {
      secciones.push({
        properties: { page: { size: { width: 12240, height: 15840, orientation: PageOrientation.LANDSCAPE }, margin: { top: 1300, bottom: 1000, left: 1000, right: 1000, header: 400 } } },
        headers: { default: hdr }, footers: { default: pie(c) },
        children: [
          h1('Anexo B. Plan de Mejoramiento'),
          p('Contenido mínimo conforme al Artículo 28: actividades concretas, responsables, plazos, recursos administrativos y financieros, y soportes de efectividad. Se envía a la ARL y su avance se reporta cada año en julio.', { size: 19, color: '475569' }),
          plan
        ]
      });
    }

    const evid = anexoEvidencias(ev, estado);
    if (evid.length) {
      secciones.push({
        properties: { page: { size: { width: 12240, height: 15840 }, margin: { top: 1500, bottom: 1200, left: 1440, right: 1440, header: 500 } } },
        headers: { default: hdr }, footers: { default: pie(c) },
        children: [h1('Anexo C. Evidencias del Plan de Mejoramiento'), p('Imágenes adjuntas a los ítems calificados «No cumple».', { size: 19, color: '475569' }), ...evid]
      });
    }

    return new Document({
      creator: c.responsable || 'Autoevaluación SG-SST',
      title: `Informe de Autoevaluación SG-SST ${c.anio || ''} — ${c.razon || ''}`,
      description: 'Resolución 0312 de 2019',
      numbering: { config: [{ reference: 'vinetas', levels: [{ level: 0, format: docx.LevelFormat.BULLET, text: '•', alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } }] }] },
      styles: {
        default: { document: { run: { font: F, size: 22 } } },
        paragraphStyles: [{ id: 'Heading1', name: 'Heading 1', basedOn: 'Normal', next: 'Normal', quickFormat: true, run: { font: F, size: 26, bold: true, color: '0F172A' }, paragraph: { spacing: { before: 280, after: 120 }, keepNext: true, outlineLevel: 0 } }]
      },
      sections: secciones
    });
  }

  function pie(c) {
    return new Footer({
      children: [new Paragraph({
        alignment: AlignmentType.CENTER,
        children: [run(`${c.razon || 'Empresa'} · Autoevaluación SG-SST ${c.anio || ''} · Res. 0312 de 2019 · Página `, { size: 16, color: '64748B' }), new TextRun({ children: [PageNumber.CURRENT], font: F, size: 16, color: '64748B' })]
      })]
    });
  }

  const REL_FUENTES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/fontTable';

  /** La librería docx escribe word/fontTable.xml sin su relación en document.xml.rels (paquete OPC incompleto).
   *  Se agrega la relación y se reempaqueta sin entradas de carpeta, para máxima compatibilidad con Word. */
  async function repararPaquete(entrada, tipoSalida) {
    const zip = await JSZip.loadAsync(entrada, { createFolders: false });
    const ruta = 'word/_rels/document.xml.rels';
    const f = zip.file(ruta);
    if (f && zip.file('word/fontTable.xml')) {
      let xml = await f.async('string');
      if (!xml.includes(REL_FUENTES)) {
        xml = xml.replace('</Relationships>', `<Relationship Id="rIdFontTable" Type="${REL_FUENTES}" Target="fontTable.xml"/></Relationships>`);
        zip.file(ruta, xml);
      }
    }
    // Copia solo los archivos (sin entradas de carpeta) a un paquete nuevo.
    const limpio = new JSZip();
    const nombres = Object.keys(zip.files).filter((n) => !zip.files[n].dir);
    for (const n of nombres) limpio.file(n, await zip.file(n).async('uint8array'), { createFolders: false });
    return limpio.generateAsync({ type: tipoSalida, compression: 'DEFLATE', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' });
  }

  async function generarBlob(model) {
    return repararPaquete(await docx.Packer.toBlob(construir(model)), 'blob');
  }
  async function generarBuffer(model) {
    return repararPaquete(await docx.Packer.toBuffer(construir(model)), 'nodebuffer');
  }

  return { construir, generarBlob, generarBuffer, ajustar, LIMITES, dataUrlABytes };
}));
