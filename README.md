# Informe de Autoevaluación SG-SST · Resolución 0312 de 2019

Genera el **informe en Word (.docx)** de la autoevaluación de Estándares Mínimos del SG-SST, con **vista previa en vivo** al lado,
gráficas PHVA, valoración del Art. 28, Plan de Mejoramiento y logos opcionales.

- Soporta las tres tablas de la resolución: **7, 21 y 60 estándares** (se elige sola según trabajadores y clase de riesgo).
- Funciona **100 % en el navegador**: los datos de las empresas no salen del equipo ni se guardan.
- Lee el **Respaldo JSON** del sistema de autoevaluación de 60 estándares, o se diligencia directamente en la página.
- Calcula la **fecha límite de reporte a la ARL** (Art. 28) a partir de la fecha de aplicación y avisa del caso de **unidades agropecuarias** (Art. 7).
- Permite adjuntar **fotos de evidencia** a los ítems «No cumple» del Plan de Mejoramiento (Anexo C del Word).
- Guarda un **borrador local** opcional y avisa antes de cerrar la pestaña con cambios sin guardar.

## Usar

1. Abre `index.html` con doble clic (funciona por `file://`, sin servidor ni internet; los ejemplos van embebidos en `data/ejemplos.js`).
2. Arrastra el Respaldo JSON (o diligencia los datos y la calificación).
3. Sube los logos si quieres (consultor y/o empresa) y, en el Plan de Mejoramiento, hasta 4 fotos por ítem «No cumple».
4. Revisa la vista previa y pulsa **Descargar informe (.docx)**.

**Borrador y respaldo.** «Guardar borrador» usa `localStorage` de tu navegador (solo en ese equipo; se puede borrar). «Descargar respaldo» genera un JSON v2 que incluye logos y fotos. Un respaldo v1 anterior se sigue leyendo.

**Plazo ARL (Art. 28).** Crítico (< 60 %): reporte a la ARL 3 meses después de la autoevaluación. Moderadamente aceptable (60–85 %): 6 meses. Aceptable (> 85 %): sin plazo de reporte; conservar evidencias e incluir en el Plan Anual de Trabajo.

**Ejemplos.** Edita `ejemplos/*.json` y ejecuta `npm run build:ejemplos` para regenerar `data/ejemplos.js` (una prueba verifica que estén sincronizados).

## Estructura

```
index.html            Interfaz (panel de datos + vista previa)
src/logic.js          Lógica de la resolución: tabla aplicable, puntajes, Art. 28 (sin dependencias; probada con Node)
src/report.js         Generador del .docx
src/charts.js         Gráficas (Chart.js → imagen)
src/app.js            Interfaz y eventos
src/styles.css        Estilos
data/catalogo.js      Tabla de Valores (60 ítems, Art. 27) y tablas de 7 y 21 estándares
data/ejemplos.js      GENERADO desde ejemplos/*.json (npm run build:ejemplos)
ejemplos/             Respaldos de demostración (datos ficticios)
scripts/              build-ejemplos.js · build-site.js (carpeta publicable con lista blanca)
.github/workflows/    test.yml (pruebas) · pages.yml (despliegue en GitHub Pages)
vendor/               Librerías incluidas (docx, docx-preview, JSZip, Chart.js) con sus licencias; no requiere internet
tests/                Pruebas automáticas
docs/NORMA.md         Base normativa y puntos por validar
input/  output/       Carpetas de trabajo locales (el contenido real no se sube a Git)
```

## Pruebas

```bash
npm install
npm test
```

## Publicar en GitHub Pages

1. Sube el repositorio y deja la rama `main`.
2. En *Settings → Pages → Build and deployment → Source* elige **GitHub Actions**.
3. Cada `push` a `main` ejecuta `.github/workflows/pages.yml`: corre las pruebas y, solo si pasan, publica `_site/`.

`npm run build:site` copia únicamente `index.html`, `src/`, `data/` y `vendor/` (lista blanca) y falla si encuentra algo privado; nunca se publican `input/`, `output/`, respaldos ni `.docx`. Una prueba lo verifica.

## Privacidad

`.gitignore` excluye `input/`, `output/`, los respaldos y los `.docx`. No subas respaldos ni informes de clientes reales al repositorio.

## Calidad del Word

Todas las filas de tabla llevan `cantSplit` (no se parten entre páginas) y las tablas largas repiten el encabezado (`tableHeader`). Las imágenes se reducen al área útil y nunca se amplían. Revisado con LibreOffice y con el validador de OOXML; **no se ha probado en Microsoft Word**: abre un informe de muestra antes de entregarlo a un cliente.

## Importante

Lee `docs/NORMA.md`: el mapeo de las tablas de 7 y 21 estándares a la Tabla de Valores está **pendiente de validar** contra el formulario oficial.
La herramienta apoya el informe; no reemplaza el criterio del profesional con licencia ni el registro oficial ante el Ministerio y la ARL.
