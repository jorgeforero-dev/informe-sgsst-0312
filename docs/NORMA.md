# Base normativa y puntos por validar

Herramienta basada en la **Resolución 0312 de 2019** (Ministerio del Trabajo, Colombia).
Texto de consulta: <https://www.alcaldiabogota.gov.co/sisjur/normas/Norma1.jsp?i=82666>

## Qué implementa la herramienta

| Tema | Artículo | Implementación |
|---|---|---|
| ≤ 10 trabajadores, riesgo I–III → 7 estándares | Art. 3 | `seleccionarTabla` |
| Unidad agropecuaria ≤ 10 trabajadores permanentes, riesgo I–III → 3 estándares (identificar peligros, evaluar y controlar riesgos; actividades de prevención de AT y EL; proteger la seguridad y salud de todas las personas de la unidad), sin tabla de valores | Art. 7 | `seleccionarTabla` devuelve `alerta` + `OBLIGACIONES_ART7`; la interfaz muestra el aviso y no genera informe |
| ≤ 10 trabajadores, riesgo IV–V → 60 estándares | Art. 8 | `seleccionarTabla` |
| 11–50 trabajadores, riesgo I–III → 21 estándares | Art. 9 | `seleccionarTabla` |
| 11–50 trabajadores, riesgo IV–V → 60 estándares | Art. 15 | `seleccionarTabla` |
| > 50 trabajadores (cualquier riesgo) → 60 estándares | Art. 16 | `seleccionarTabla` |
| Autoevaluación cada diciembre; plan de mejora dentro del Plan Anual | Art. 26 | Texto del informe |
| Tabla de Valores (100 puntos; cumple = máximo, no cumple = 0; «No aplica» = máximo en tablas de menos de 50 trabajadores con riesgo I–III) | Art. 27 | `evaluar`, `data/catalogo.js` |
| Valoración: < 60 % crítico · 60–85 % moderadamente aceptable · > 85 % aceptable, con acciones y plazos | Art. 28 | `valorar` |
| Plan de mejoramiento: actividades, responsables, plazos, recursos y soportes de efectividad; avance cada julio | Art. 28 | Anexo B del informe; fotos de evidencia en el Anexo C |
| Plazo de reporte a la ARL: crítico → 3 meses; moderadamente aceptable → 6 meses; aceptable → conservar evidencias e incluir en el Plan Anual | Art. 28 | `plazoARL(puntaje, fechaISO)` (suma meses en UTC; si el día no existe en el mes destino usa el último día del mes); se muestra en la interfaz y en la sección 5 del .docx |

## Verificado

- Los 60 ítems del catálogo y sus pesos coinciden con la Tabla de Valores del Art. 27 (suma 100; ciclos 25 / 60 / 5 / 10). Las pruebas lo comprueban.
- Escala del Art. 28 y sus acciones.
- Pruebas automáticas: suma exacta de pesos = 100 (sin tolerancia), 25/60/5/10 por ciclo, códigos únicos y con formato válido, casos del Art. 7, `sumarMeses` (año bisiesto, fin de mes, fecha inválida) y `plazoARL` (18/06/2027 y 18/03/2027 en los ejemplos).

## Pendiente de validar por el profesional (antes de usar con clientes)

1. **Mapeo de las tablas de 7 y 21 estándares a los códigos de la Tabla de Valores** (`tablas` en `data/catalogo.js`).
   Los enunciados de los 7 y 21 estándares provienen de los Arts. 3 y 9, pero la asignación de cada uno al código de la
   Tabla de Valores (por ejemplo, «Evaluaciones médicas ocupacionales» → 3.1.4) es una interpretación. Contrástela con el
   formulario oficial del Ministerio del Trabajo y ajuste el JSON si hay diferencias.
2. **Calificación en las tablas de 7 y 21**: se aplica el Art. 27 — los ítems fuera de la tabla se califican «No aplica» con puntaje máximo.
   Confirme que ese es el criterio del aplicativo oficial para su caso.
3. **«No aplica» en la tabla de 60**: no se ofrece (el Art. 27 lo prevé para empresas de menos de 50 trabajadores con riesgo I–III).
4. **Valor exacto de 85 %**: la norma dice «entre 60 % y 85 %» y «mayor a 85 %». Se trata 85 % como Moderadamente aceptable.
5. **Plazo ARL**: se cuenta desde la *fecha de aplicación* digitada, en meses calendario. Si su ARL usa otro criterio de conteo, ajuste `plazoARL`. Sin fecha de aplicación, el informe lo indica y no inventa una fecha.
6. **Art. 7 (agropecuarias)**: la herramienta solo avisa y lista las 3 obligaciones; no existe tabla de valores para ese caso. Confirme con el Ministerio cómo se reporta.
7. **Microsoft Word**: el .docx se validó con LibreOffice y el validador OOXML, pero no se abrió en Word.
8. Vigencia: revise si el Ministerio ha modificado la resolución desde la fecha de elaboración de esta herramienta.

Esta herramienta apoya la elaboración del informe; no reemplaza el criterio del profesional con licencia en SST
ni el registro oficial de la autoevaluación ante el Ministerio del Trabajo y la ARL.
