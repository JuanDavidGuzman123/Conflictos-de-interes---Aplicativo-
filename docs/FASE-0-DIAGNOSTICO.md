# FASE 0 — Diagnóstico del archivo Excel

**Proyecto:** Identificación y seguimiento de conflictos de interés  
**Documento:** Diagnóstico técnico y funcional de la fuente oficial  
**Fecha del análisis:** 2026-11-26  
**Estado:** Fase 0 terminada. No se ha creado código, base de datos ni migraciones.

---

## 0. Ficha técnica del archivo

| Dato | Valor |
|---|---|
| Nombre | `0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx` |
| Ruta analizada | `/home/juandg/Descargas/0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx` |
| Tamaño | 2.117.486 bytes |
| Última modificación | 2026-11-26 11:39:56 -0500 |
| SHA-256 | `ce2410555e96ef828089361569084295828d63f08524f4892e43b62f6a78ca8b` |
| Formato | Microsoft Excel 2007+ (`.xlsx`) |
| Hojas | 9 |
| Hojas de personas/declaraciones | 7 |
| Hojas de resumen/referencia | 2 (`Hoja3`, `Valoración al riesgo`) |
| Filas de datos en hojas de personas | 8.446 |
| Cédulas distintas globales | 4.488 valores en bruto; 4.486 cédulas normalizadas (incluye errores de digitación; ver sección 7) |

> El archivo original **no fue modificado**. Todo el análisis se hizo en modo lectura con `openpyxl 3.1.5`, usando valores cacheados (`data_only=True`). El hash anterior permite verificar que la fuente no cambió durante el diagnóstico.

---

## 1. Resumen ejecutivo

El Excel es una matriz administrativa real, con información útil pero **heterogénea y con errores de captura**. No es una base de datos normalizada. Los hallazgos más importantes son:

1. **La cédula del declarante es el identificador natural de la persona** en todas las hojas de personas. Una misma cédula aparece en varias hojas y con varias declaraciones.
2. **Solo la hoja `1. Identificación` tiene un identificador estable de declaración: `COD`** (335 códigos únicos, sin duplicados). Las otras seis hojas de personas no tienen `COD`.
3. **No existe un campo explícito de estado, tipo de persona, fecha de ingreso ni fecha de retiro.** Los nombres de las hojas (`ADM Activos`, `ADM Retirados`, etc.) son pistas, no una fuente confiable de estado.
4. **Hay 193 filas con columnas desplazadas** en `ADM Retirados` y `F.V Retirados`. Son recuperables si se detecta la variante de layout, pero si se leen con el encabezado normal producen fechas, años, parentescos y cargos en columnas equivocadas.
5. **Hay 13 grupos de filas duplicadas después de normalizar** (8 pares idénticos en bruto, 16 filas, y 5 pares que solo difieren en tipo de dato u hora). No deben generar declaraciones duplicadas.
6. **Hay 41 coincidencias de `(cédula, fecha)` entre hojas distintas**, que pueden ser la misma declaración replicada o dos declaraciones diferentes. No se pueden fusionar sin revisión.
7. **Hay 30 personas que aparecen a la vez en hojas de activos y de retirados.** No se puede asumir que la hoja define el estado.
8. **Hay 26 nombres asociados a más de una cédula**, compatibles con errores de digitación (dígitos adicionales, faltantes o cambiados). No deben corregirse automáticamente sin revisión.
9. **Hay 110 filas en `1. Identificación` sin fecha, sin marcador de conflicto y sin declarado.** Parecen registros de personas incompletos. Deben ir a revisión, no descartarse.
10. **El archivo tiene un vínculo externo a un archivo local de Windows** (`C:\Users\Cumplimiento\Downloads\reporteUsuarios (31).xls`) y una fórmula rota `#REF!`. Los valores cacheados pueden estar desactualizados.

**Conclusión:** el aplicativo puede construirse, pero antes de programar la sincronización se deben confirmar las decisiones funcionales de la sección 11, especialmente la granularidad de la declaración y el manejo del historial laboral, porque el Excel no contiene periodos laborales explícitos.

---

## 2. Estructura general del Excel

### 2.1 Matriz de hojas

| Hoja | Visible | Fila de encabezado | Filas de datos | Cédulas distintas | ¿Genera personas? | ¿Genera declaraciones? | Observación |
|---|---:|---:|---:|---:|---|---|---|
| `Hoja3` | Sí | 3 | 27 | 0 | No | No | Resumen/tabla dinámica. No contiene personas. |
| `ADM Activos` | Sí | 4 | 1.031 | 223 | Sí | Sí | 13 columnas reales (A–M). |
| `ADM Retirados` | Sí | 4 | 708 | 343 | Sí | Sí | 12 columnas normales (A–L) + columna M usada solo en el bloque desplazado. |
| `Relación Pasantes, Practicantes` | Sí | 4 | 241 | 237 | Sí | Sí | Filas 1–3 ocultas. 12 columnas (A–L). |
| `F. de Venta nómina` | Sí | 4 | 2.365 | 843 | Sí | Sí | Filas 1–3 ocultas. 14 columnas (A–N). Columna G casi vacía y con `#REF!`. |
| `F.V Retirados` | Sí | 4 | 2.723 | 2.055 | Sí | Sí | 12 columnas normales (A–L), pero bloques usan hasta N. |
| `Otros terceros` | Sí | 4 | 1.043 | 966 | Sí | Sí | 12 columnas (A–L). |
| `Valoración al riesgo` | Sí | 3 | 117 cargos | 0 | No | No | Tabla de referencia cargo → nivel de riesgo. |
| `1. Identificación` | **Oculta** | 2 | 335 | 310 | Sí | Sí | `COD` único. Subencabezados en fila 3. |

> La suma de filas de las siete hojas de personas es 8.446. La suma de cédulas distintas por hoja es mayor que 4.486 porque una persona puede aparecer en varias hojas.

### 2.2 Distribución de columnas reales

- `ADM Activos` declara un rango `A1:DP1035`, pero **solo tiene datos hasta la columna M**. Las columnas N–DP existen por formato/estilos, no por información.
- `F.V Retirados` declara `A1:V2727`, pero **solo usa A–N**. Las columnas O–V están vacías.
- `ADM Retirados` usa A–L en el layout normal y A–M en el bloque desplazado.
- `1. Identificación` usa A–S; R no tiene encabezado y S se titula `MEDICION`.

### 2.3 Fórmulas y vínculos externos

| Ubicación | Fórmula / vínculo | Riesgo |
|---|---|---|
| `F.V Retirados!E1365:E1366` | `=VLOOKUP(B1365,'[1]Hoja 1'!$A$2:$M$12029,13,)` | Depende de un archivo externo de Windows. El valor cacheado es `ACTIVO`, pero no es reproducible en Linux. |
| `F. de Venta nómina!G2123` | `=VLOOKUP(B2123,#REF!,1,)` | Fórmula rota. El valor cacheado es `#REF!`. |
| Vínculo externo del libro | `file:///C:\Users\Cumplimiento\Downloads\reporteUsuarios%20(31).xls` | Ruta local inexistente fuera del equipo original. |

**Regla propuesta:** el sincronizador debe leer valores cacheados (`data_only=True`), pero debe registrar y enviar a revisión cualquier celda con fórmula, `#REF!`, `#N/A` o dependencia externa.

---

## 3. Descripción detallada de cada hoja

### 3.1 `Hoja3` — resumen, no fuente de personas

- Rango: `A3:H29`.
- Contiene dos tablas dinámicas de conteo por proceso/municipio y una tabla de subprocesos.
- Totales visibles: 100 conflictos, 66 por subproceso.
- No contiene cédulas, nombres ni fechas de personas.
- **Decisión:** no genera personas ni declaraciones. Puede usarse como referencia de control, pero no como fuente.

### 3.2 `ADM Activos`

- Rango: `A1:DP1035`; encabezado en fila 4; datos en filas 5–1035.
- 1.031 filas, 223 cédulas distintas.
- Columnas:

| Col | Campo | Tipo observado | Observación |
|---|---|---|---|
| A | `NO. CARPETA` | Texto | `FORMS`, `FORMATO`, `CARPETA 1`…`CARPETA 10`, variantes con `FV`, `RETIR`, etc. No es identificador de persona. |
| B | `CEDULA DECLARANTE` | Entero/texto | Identificador principal de persona. |
| C | `NOMBRE DECLARANTE` | Texto | Nombres en mayúsculas, con espacios dobles y órdenes variables. |
| D | `CARGO DECLARANTE` | Texto | Cargo al momento de la declaración. |
| E | `PROCESO/MUNICIPIO` | Texto | Proceso o municipio, según la hoja. |
| F | `SUBPROCESO` | Texto | Solo en esta hoja y en `F. de Venta nómina`. |
| G | `FECHA DILIGENCIAMIENTO FORMATO` | Fecha/hora | Todas las filas son `datetime`. |
| H | `AÑO` | Entero | Derivable de G; no debe usarse como fuente si hay conflicto. |
| I | `¿RELACIONÓ CONFLICTO?` | `SI`/`NO` | 1 fila vacía. |
| J | `NOMBRE DECLARADO` | Texto | `N/A` cuando no hay conflicto. |
| K | `CARGO DECLARADO` | Texto | `N/A` cuando no hay conflicto. |
| L | `TIPO DE CONFLICTO` | Texto | En la práctica es el **parentesco** (`HERMANA`, `PRIMA`, `PAREJA`, etc.), no una tipología de conflicto. |
| M | `¿DECLARACIÓN DE IMPEDIMENTO?` | Texto | `NO`, `SI`, `N/A`, `-`, vacío. |

- 96 grupos `(cédula, fecha)` tienen más de una fila: corresponden a varios declarados en una misma fecha.
- 2 filas son duplicados exactos: 66/67 y 359/360.
- 4 filas tienen `RELACIONÓ = NO` pero nombre declarado presente: 280, 281, 633, 639.
- 1 fila tiene `RELACIONÓ` vacío.
- 1 fila tiene año distinto al de la fecha: fila 974 (fecha 2026-05-14, año 2025).
- **Layout:** todas las filas son normales; no hay desplazamientos.

### 3.3 `ADM Retirados`

- Rango: `A1:M712`; encabezado en fila 4; datos en filas 5–712.
- 708 filas, 343 cédulas distintas.
- Columnas normales (filas 5–637): A `NO. CARPETA`, B `CEDULA DECLARANTE`, C `NOMBRE DECLARANTE`, D `CARGO DECLARANTE`, E `PROCESO/MUNICIPIO`, F `FECHA DILIGENCIAMIENTO FORMATO`, G `AÑO`, H `¿RELACIONÓ CONFLICTO?`, I `NOMBRE DECLARADO`, J `CARGO DECLARADO`, K `TIPO DE CONFLICTO`, L `¿DECLARACIÓN DE IMPEDIMENTO?`.
- **Bloque desplazado +1:** filas 638–712 (75 filas). El encabezado no tiene `SUBPROCESO`, pero los datos sí lo incluyen en F. La correspondencia real es:

| Columna física | Contenido real en filas 638–712 |
|---|---|
| A | `NO. CARPETA` |
| B | `CEDULA DECLARANTE` |
| C | `NOMBRE DECLARANTE` |
| D | `CARGO DECLARANTE` |
| E | `PROCESO/MUNICIPIO` |
| F | `SUBPROCESO` |
| G | `FECHA DILIGENCIAMIENTO FORMATO` |
| H | `AÑO` |
| I | `¿RELACIONÓ CONFLICTO?` |
| J | `NOMBRE DECLARADO` |
| K | `CARGO DECLARADO` |
| L | `TIPO DE CONFLICTO` |
| M | `¿DECLARACIÓN DE IMPEDIMENTO?` |

- Consecuencia de leer el bloque sin detectar la variante: la fecha cae en `RELACIONÓ`, el año cae en `NOMBRE DECLARADO`, el parentesco cae en `IMPEDIMENTO`, etc. Por eso aparecen valores como `RELACIONÓ = 2025` o `IMPEDIMENTO = CUÑADO`.
- 77 valores de fecha no son `datetime`: 75 son el bloque desplazado y 2 son cadenas (`31-11-2023`, `21/011/2020`).
- 8 filas tienen año distinto al de la fecha.
- 1 duplicado exacto: filas 20/21.
- 3 filas con `RELACIONÓ = SI` sin declarado; 5 con `RELACIONÓ = NO` con declarado. Parte de estas detecciones puede deberse al desplazamiento.
- Columna M: 73 valores, usada solo por el bloque desplazado.

### 3.4 `Relación Pasantes, Practicantes`

- Rango: `A1:L245`; encabezado en fila 4; filas 1–3 ocultas; datos en filas 5–245.
- 241 filas, 237 cédulas distintas (1 fila sin cédula, 1 cédula no numérica `T.I`).
- Columnas: A `NO. CARPETA`, B `CEDULA DECLARANTE`, C `NOMBRE DECLARANTE`, D `CARGO DECLARANTE`, E `PROCESO/MUNICIPIO`, F `FECHA DILIGENCIAMIENTO FORMATO`, G `AÑO`, H `¿RELACIONÓ CONFLICTO?`, I `NOMBRE DECLARADO`, J `CARGO DECLARADO`, K `TIPO DE CONFLICTO`, L `¿DECLARACIÓN DE IMPEDIMENTO?`.
- 239 grupos `(cédula, fecha)`; 2 grupos con más de una fila.
- 2 fechas en texto: `06/30/2026` (formato MM/DD/YYYY) y `18/06/206` (año incompleto).
- 1 fila con `RELACIONÓ = SI` sin declarado.
- No hay desplazamientos de columnas.

### 3.5 `F. de Venta nómina`

- Rango: `A1:N2369`; encabezado en fila 4; filas 1–3 ocultas; datos en filas 5–2369.
- 2.365 filas, 843 cédulas distintas.
- Columnas: A `NO. CARPETA`, B `CEDULA DECLARANTE`, C `NOMBRE DECLARANTE`, D `CARGO DECLARANTE`, E `PROCESO/MUNICIPIO`, F `SUBPROCESO`, G (sin encabezado útil; solo `#REF!` en una fila), H `FECHA DILIGENCIAMIENTO FORMATO`, I `AÑO`, J `¿RELACIONÓ CONFLICTO?`, K `NOMBRE DECLARADO`, L `CARGO DECLARADO`, M `TIPO DE CONFLICTO`, N `¿DECLARACIÓN DE IMPEDIMENTO?`.
- 2.293 grupos `(cédula, fecha)`; 69 grupos con más de una fila.
- 2 duplicados exactos: 1163/1164 y 1186/1187.
- 11 filas sin fecha válida: 7 sin fecha y 4 con fecha en texto (`29/02/2021` repetido, `21/04/20226`).
- 1 fecha imposible: fila 1270, `1905-07-12`, cédula 1106333972. Probable error de digitación; revisar.
- 4 filas con año distinto al de la fecha.
- 1 fila con `RELACIONÓ = NO` pero declarado presente (fila 1339).
- 1 fila con texto libre en `RELACIONÓ`: “LA MAMÁ ES LA DUEÑA DEL LOCAL DONDE ESTÁ EL PUNTO.”
- No hay desplazamientos de columnas.

### 3.6 `F.V Retirados`

- Rango: `A1:V2727`; encabezado en fila 4; datos en filas 5–2727.
- 2.723 filas, 2.055 cédulas distintas (3 filas sin cédula; 1 cédula con pipe `1021662114|`).
- Columnas normales (mayoría): A `NO. CARPETA`, B `CEDULA DECLARANTE`, C `NOMBRE DECLARANTE`, D `CARGO DECLARANTE`, E `PROCESO/MUNICIPIO`, F `FECHA DILIGENCIAMIENTO FORMATO`, G `AÑO`, H `¿RELACIONÓ CONFLICTO?`, I `NOMBRE DECLARADO`, J `CARGO DECLARADO`, K `TIPO DE CONFLICTO`, L `¿DECLARACIÓN DE IMPEDIMENTO?`.
- **Bloques desplazados:**
  - Filas 1365–1366: variante +1 con columna de estado insertada. E contiene `ACTIVO` (fórmula externa), F contiene el municipio (`ALVARADO`), G contiene la fecha, H el año, I `RELACIONÓ`, J nombre declarado, K cargo declarado, L tipo, M impedimento.
  - Filas 1367–1368: variante +2. E municipio, F subproceso, G vacía, H fecha, I año, J `RELACIONÓ`, K nombre declarado, L cargo declarado, M tipo, N impedimento.
  - Filas 2614–2727 (114 filas): variante +2. F subproceso, G vacía, H fecha, I año, J `RELACIONÓ`, K nombre declarado, L cargo declarado, M tipo, N impedimento.
- Consecuencia de leer sin detectar la variante: fechas en `RELACIONÓ`, cargos en `IMPEDIMENTO`, etc. Por eso aparecen valores como `RELACIONÓ = 2026-04-21` o `IMPEDIMENTO = ASESOR DE VENTAS`.
- 135 valores de fecha no son `datetime`: 118 corresponden a bloques desplazados y 17 son cadenas de fecha o valores inválidos.
- 1 fila con año distinto al de la fecha.
- 3 duplicados exactos: 1425/1540, 2696/2726 y 2697/2727.
- 39 cédulas tienen más de una variante de nombre (tildes, orden, errores).
- Columnas M y N: 116 valores cada una, usadas por los bloques desplazados.

### 3.7 `Otros terceros`

- Rango: `A1:L1047`; encabezado en fila 4; datos en filas 5–1047.
- 1.043 filas, 966 cédulas distintas (1 fila sin cédula; 2 cédulas no numéricas).
- Columnas: A `NO. CARPETA`, B `CEDULA DECLARANTE`, C `NOMBRE DECLARANTE`, D `CARGO DECLARANTE`, E `PROCESO/MUNICIPIO`, F `FECHA DILIGENCIAMIENTO FORMATO`, G `AÑO`, H `¿RELACIONÓ CONFLICTO?`, I `NOMBRE DECLARADO`, J `CARGO DECLARADO`, K `TIPO DE CONFLICTO`, L `¿DECLARACIÓN DE IMPEDIMENTO?`.
- 1.006 grupos `(cédula, fecha)`; 37 grupos con más de una fila.
- 5 pares de filas duplicadas después de normalizar: 706/713, 707/714, 708/717, 709/718, 710/719. Solo difieren en tipo de dato, hora o espacios.
- 2 fechas no válidas como fecha: 1 vacía y 1 en texto (`13/10/2026`).
- 1 fila con `RELACIONÓ = si` en minúscula.
- 151 personas de esta hoja también aparecen en `F.V Retirados`.
- No hay desplazamientos de columnas.

### 3.8 `Valoración al riesgo` — tabla de referencia

- Rango: `A1:I121`; encabezado en fila 3 y etiquetas de nivel en fila 4.
- 117 filas de cargos, 115 cargos distintos.
- Columnas: A `CARGO`; B–F niveles 1–5 (`Riesgo Bajo`, `Riesgo Moderado`, `Riesgo Considerable`, `Riesgo Alto`, `Riesgo muy Alto`); G `Criterio Nivel de Riesgo`; H `Observación`.
- El nivel se codifica por la columna que contiene el número (B=1, C=2, D=3, E=4, F=5).
- 2 cargos duplicados: `LIDER PAPELERIA CONTABLE` y `OPERADOR CENTRAL DE MONITOREO`.
- 4 filas con más de un nivel: `AUDITOR` (4 y 5), `AUDITOR CONTROL INTERNO` (4 y 5), `AUDITOR JUNIOR` (3 y 4), `AUDITOR OPERATIVO` (4 y 5).
- **No genera personas ni declaraciones.** Es una tabla de referencia.
- Cobertura: en las hojas de personas hay 421 cargos distintos (normalizados); solo 104 coinciden con esta tabla. 317 no tienen nivel de riesgo asignado. La tabla está incompleta o los nombres de cargo no están normalizados.

### 3.9 `1. Identificación` — hoja oculta con `COD`

- Rango: `A1:S338`; encabezado en fila 2; subencabezados en fila 3; datos en filas 4–338.
- 335 filas de datos, 335 `COD` únicos, 310 cédulas declarantes distintas.
- Columnas:

| Col | Campo | Observación |
|---|---|---|
| A | `COD` | Identificador estable y único (`C155`, `C156`, …, `C335`). |
| B | `FECHA DECLARACION` | Mixto: 199 cadenas `dd/mm/yyyy`, 26 `datetime`, 110 vacías. |
| C | `CEDULA DECLARANTE` | Identificador de persona. |
| D | `SITIO DE VENTA` | Texto; 203 valores. |
| E | `NOMBRE DECLARANTE` | Texto. |
| F | `CARGO DECLARANTE` | Texto. |
| G | `PROCESO` | Texto. |
| H | `RELACIONÓ CONFLICTO?` → `SI` | 99 filas de datos. |
| I | `RELACIONÓ CONFLICTO?` → `NO` | 126 filas de datos. |
| J | `RELACIONÓ CONFLICTO?` → `OTRO` | Sin filas de datos; solo el subencabezado. |
| K | `CEDULA DECLARADO` | 100 valores. |
| L | `SITIO DE VENTA` | 308 valores; contiene `#N/A` en varias filas. |
| M | `NOMBRE DECLARADO` | 100 valores. |
| N | `PROCESO` | 35 valores. |
| O | `CARGO DECLARADO` | 99 valores. |
| P | `MUNICIPIO` | 221 valores. |
| Q | `EXISTE CONFLICTO?` | Parentesco o texto libre; 94 valores. |
| R | Sin encabezado | Valores 40, 50, 60, 80, 100 y `RETIRADO`. |
| S | `MEDICION` | Texto libre con factores de riesgo o descripciones. |

- Composición de las 335 filas:
  - 99 filas con `SI`, fecha y declarado.
  - 126 filas con `NO`, fecha y sin declarado.
  - 110 filas sin marcador, sin fecha y sin declarado (registros incompletos de persona).
- 3 filas tienen fecha `2020-01-12` para la misma cédula 28951116. Por el contexto (noviembre/diciembre de 2020), es probable que el valor original fuera `01/12/2020` y Excel lo interpretó como 12 de enero. **Ambigüedad de fecha.**
- La hoja está oculta, pero es la única con identificador estable de declaración. Debe procesarse igualmente.

---

## 4. Campos identificados y tipos

### 4.1 Campos comunes en las seis hojas de personas (excepto `1. Identificación`)

| Campo lógico | `ADM Activos` | `ADM Retirados` | `Pasantes` | `F. de Venta` | `F.V Retirados` | `Otros terceros` | Tipo |
|---|---|---|---|---|---|---|---|
| `NO. CARPETA` | A | A | A | A | A | A | Texto |
| `CEDULA DECLARANTE` | B | B | B | B | B | B | Entero/texto |
| `NOMBRE DECLARANTE` | C | C | C | C | C | C | Texto |
| `CARGO DECLARANTE` | D | D | D | D | D | D | Texto |
| `PROCESO/MUNICIPIO` | E | E | E | E | E | E | Texto |
| `SUBPROCESO` | F | — | — | F | — | — | Texto |
| `FECHA DILIGENCIAMIENTO` | G | F | F | H | F | F | Fecha |
| `AÑO` | H | G | G | I | G | G | Entero |
| `¿RELACIONÓ CONFLICTO?` | I | H | H | J | H | H | `SI`/`NO` |
| `NOMBRE DECLARADO` | J | I | I | K | I | I | Texto |
| `CARGO DECLARADO` | K | J | J | L | J | J | Texto |
| `TIPO DE CONFLICTO` | L | K | K | M | K | K | Texto (parentesco) |
| `¿DECLARACIÓN DE IMPEDIMENTO?` | M | L | L | N | L | L | Texto |

### 4.2 Campos exclusivos de `1. Identificación`

`COD`, `FECHA DECLARACION`, `SITIO DE VENTA`, `RELACIONÓ CONFLICTO?` (SI/NO/OTRO), `CEDULA DECLARADO`, `NOMBRE DECLARADO`, `PROCESO`, `CARGO DECLARADO`, `MUNICIPIO`, `EXISTE CONFLICTO?`, `MEDICION` y la columna R sin encabezado.

### 4.3 Campos que **no** existen en el Excel

Estos campos del modelo propuesto no tienen fuente directa:

- `tipoPersona` explícito.
- `estado` explícito (activo/retirado/inactivo).
- `fechaIngreso` y `fechaRetiro` laborales.
- `dependencia` como campo separado (se aproxima con `PROCESO/MUNICIPIO` y `SUBPROCESO`).
- Identificador de declaración distinto de `COD` en las seis hojas sin `COD`.
- Identificador de persona distinto de la cédula.
- Versión o fecha de actualización de la declaración.

**Esto es un vacío funcional importante.** El historial laboral no puede construirse con fechas de ingreso/retiro reales porque no existen. Solo puede inferirse a partir de los cambios de cargo/proceso observados en las fechas de declaración, o mostrarse como una línea de tiempo de declaraciones. Se requiere decisión del usuario (sección 11).

---

## 5. Relaciones encontradas

### 5.1 Persona ↔ declaraciones

- La persona se identifica con `CEDULA DECLARANTE` (columna B en las seis hojas; columna C en `1. Identificación`).
- `CEDULA DECLARADO` (columna K en `1. Identificación`) es la cédula de la persona relacionada en el conflicto. **No debe usarse para crear la ficha del declarante.** Solo debe usarse como dato de la declaración y, si esa persona también existe como declarante, como vínculo opcional.
- Una persona puede tener muchas filas/declaraciones:
  - `ADM Activos`: 1.031 filas para 223 personas.
  - `ADM Retirados`: 708 filas para 343 personas.
  - `F. de Venta nómina`: 2.365 filas para 843 personas.
  - `F.V Retirados`: 2.723 filas para 2.055 personas.
  - `Otros terceros`: 1.043 filas para 966 personas.
  - `Pasantes`: 241 filas para 237 personas.
  - `1. Identificación`: 335 filas para 310 personas.
- Por tanto, **no se puede asumir que una fila = una persona**. La relación es persona 1 → N declaraciones.

### 5.2 Personas en varias hojas

- 481 cédulas normalizadas aparecen en más de una hoja (480 valores en bruto).
- Las combinaciones más frecuentes:
  - `F.V Retirados` ∩ `Otros terceros`: 151 personas.
  - `1. Identificación` ∩ `ADM Retirados`: 97.
  - `1. Identificación` ∩ `F. de Venta nómina`: 78.
  - `1. Identificación` ∩ `ADM Activos`: 76.
  - `1. Identificación` ∩ `F.V Retirados`: 33.
  - `ADM Activos` ∩ `Relación Pasantes`: 8.
  - `ADM Activos` ∩ `F.V Retirados`: 7.
  - `ADM Retirados` ∩ `Relación Pasantes`: 7.
  - `ADM Retirados` ∩ `F.V Retirados`: 12.
  - `ADM Retirados` ∩ `Otros terceros`: 5.
  - `F. de Venta nómina` ∩ `F.V Retirados`: 8.
  - `F. de Venta nómina` ∩ `Otros terceros`: 3.
  - `F. de Venta nómina` ∩ `Relación Pasantes`: 1.
  - `F.V Retirados` ∩ `Relación Pasantes`: 8.
  - `Otros terceros` ∩ `1. Identificación`: 3.
  - `Otros terceros` ∩ `Relación Pasantes`: 2.
- **Consecuencia:** la ficha de persona debe consolidar todas las apariciones por cédula. La hoja de origen es un atributo de la declaración, no de la persona.

### 5.3 Personas en hojas de activos y de retirados

- 30 cédulas aparecen simultáneamente en hojas de activos (`ADM Activos`, `F. de Venta nómina`, `Relación Pasantes`) y de retirados (`ADM Retirados`, `F.V Retirados`).
- Ejemplos: 1007302692, 1019047008, 65764460, 1006148385, 1110516686, 1106773046, 1109295830, 1109380858, 1106362556, 1111042845, 1110477265, 1119181860, 1006128348, 1104940418, 1107008500, 1106483765, 1105482779, 1105611397, 1106226943, 1105463704, 1007289442, 1006417320, 1106785693, 38015145, 38361694, 65708628, 1110463602, 11221439, 65708147, 28548636.
- **No se puede concluir que la persona esté activa o retirada solo por la hoja.** Puede ser un reintegro, una duplicación de datos o un error. Debe ir a revisión.

### 5.4 Coincidencias `(cédula, fecha)` entre hojas

Hay 41 coincidencias exactas de cédula y fecha entre hojas distintas:

| Hojas | Coincidencias | Ejemplos |
|---|---:|---|
| `ADM Activos` ∩ `Relación Pasantes` | 2 | 1110442441 (2025-08-27), 1031808419 (2025-05-08) |
| `ADM Activos` ∩ `F.V Retirados` | 3 | 65764460 (2021-11-12 y 2021-11-25), 1106773046 (2023-12-07) |
| `F. de Venta nómina` ∩ `F.V Retirados` | 12 | 1110463602, 11221439, 38361694, … |
| `F.V Retirados` ∩ `Relación Pasantes` | 1 | 1007289442 (2025-05-15) |
| `F.V Retirados` ∩ `Otros terceros` | 2 | 26430876 (2025-03-07), 1005777346 (2025-09-26) |
| `1. Identificación` ∩ `ADM Activos` | 2 | 1110587632 (2020-12-07), 1007678899 (2020-12-30) |
| `1. Identificación` ∩ `ADM Retirados` | 1 | 1110510419 (2020-12-05) |
| `1. Identificación` ∩ `F. de Venta nómina` | 14 | 1104710807, 53155796, 1104706943, 28614324, … |
| `1. Identificación` ∩ `F.V Retirados` | 4 | 1105304025, 1104707603, 28765557, 65814686 |

**No se pueden fusionar automáticamente.** Puede ser la misma declaración replicada en dos hojas o dos declaraciones diferentes de la misma fecha. Debe compararse el contenido (cargo, proceso, declarado, parentesco) y, si no hay evidencia suficiente, enviarse a revisión.

### 5.5 Relación con la tabla de valoración de riesgo

- `Valoración al riesgo` relaciona `CARGO` con un nivel de riesgo 1–5.
- No hay una llave explícita entre esa tabla y las personas. La relación sería por nombre de cargo, pero los nombres no están normalizados: 421 cargos distintos en las hojas de personas, solo 104 coinciden con la tabla.
- **Decisión:** usarla como tabla de referencia opcional, no como fuente de personas ni de declaraciones. Si se usa para clasificar riesgo, debe hacerse con normalización y revisión de los 317 cargos no mapeados.

---

## 6. Reglas de identificación propuestas

### 6.1 Persona

1. La llave primaria funcional es la **cédula normalizada del declarante**.
2. Normalización mínima:
   - Convertir a texto.
   - Eliminar espacios, puntos, guiones y prefijos (`Cc`, `C.C.`, `T.I`, `TI`).
   - Conservar solo dígitos.
   - No eliminar ceros a la izquierda sin análisis (en Colombia no suelen existir, pero no se debe asumir).
3. Si la cédula queda vacía, tiene menos de 6 dígitos, tiene más de 10 dígitos o contiene caracteres no numéricos después de normalizar, **no descartar la fila**: crear un registro en revisión.
4. Si la misma cédula aparece con nombres distintos, **no crear dos personas**. Guardar las variantes de nombre y marcar la diferencia para revisión.
5. Si el mismo nombre aparece con cédulas distintas, **no unir automáticamente**. Son posibles errores de digitación; enviar a revisión.
6. La persona se crea aunque solo exista en una fila sin fecha o sin conflicto (por ejemplo, las 110 filas incompletas de `1. Identificación`).

### 6.2 Declaración

Hay dos granularidades posibles. **Esta es la decisión funcional más importante de la Fase 0.**

**Opción A — una fila = una declaración (recomendada para preservar el dato).**

- Cada fila de cada hoja de personas es un registro de declaración.
- `datosDeclaracion` guarda la fila completa en JSON.
- En `1. Identificación`, la llave es `COD`.
- En las otras hojas, la llave técnica se construye con:
  - `hojaOrigen`
  - `cédulaDeclarante` normalizada
  - `fechaDiligencia` normalizada
  - `nombreDeclarado` normalizado
  - `cargoDeclarado` normalizado
  - `tipoConflicto` normalizado
  - `ocurrencia` (consecutivo para filas exactamente iguales)
- Ventajas: no se pierde ninguna fila; no se mezclan declaraciones; es idempotente si la fila no cambia.
- Desventajas: un formulario con varios declarados genera varias declaraciones; los cambios de nombre/cargo pueden cambiar la llave y parecer una declaración nueva.

**Opción B — un formulario = una declaración, con varios detalles.**

- Se agrupan las filas por `(hoja, cédula declarante, fecha, cargo declarante, proceso, subproceso, carpeta)`.
- `datosDeclaracion` guarda la cabecera y una lista de declarados/conflictos.
- Ventajas: refleja mejor el formulario físico; el historial de versiones es más natural.
- Desventajas: los grupos son ambiguos. Por ejemplo, la cédula 1111200605 tiene dos filas el 2023-12-22 con cargos y carpetas distintas (`JEFE COMERCIAL`/`CARPETA 1` vs `ASESOR DE VENTA`/`FORMS`). Son dos formularios distintos o una corrección. Agrupar por `(cédula, fecha)` los fusionaría incorrectamente; agrupar por más campos fragmenta el formulario cuando cambia un dato.

**Recomendación:** usar la Opción A para la base de datos y, si se necesita la vista de formulario, agrupar en la interfaz por `(cédula, fecha, cargo, proceso)` sin fusionar registros. La decisión debe confirmarse antes de la Fase 3.

### 6.3 Versiones de declaración

- Si una declaración cambia en el Excel, conservar la anterior en `VersionDeclaracion`.
- Para detectar cambios sin un ID estable en seis hojas:
  1. Calcular un `hashContenido` de la fila normalizada.
  2. Calcular una `claveNatural` con los campos que no deberían cambiar (`hoja`, `cédula`, `fecha`, `nombre declarado`, `cédula declarado`, `parentesco`).
  3. Si la `claveNatural` existe y el `hashContenido` cambió, crear una nueva versión.
  4. Si la `claveNatural` no existe pero hay una fila muy similar (misma cédula y fecha, nombre parecido), enviar a revisión en lugar de crear o fusionar automáticamente.
- En `1. Identificación`, la llave es `COD`; si el `COD` cambia, es una declaración nueva.
- Nunca borrar la versión anterior.

### 6.4 Historial laboral

- El Excel **no tiene** `fechaIngreso` ni `fechaRetiro`.
- Opciones:
  - **A. No inventar periodos.** Guardar cada declaración con su cargo/proceso/fecha y mostrar una línea de tiempo. El “historial laboral” sería una vista derivada de las declaraciones, no una entidad con fechas de ingreso/retiro.
  - **B. Inferir periodos.** Agrupar cambios de cargo/proceso por persona y usar la primera y última fecha de declaración como aproximación de ingreso/retiro. Marcar todo como “inferido” y no usarlo para estados oficiales.
- **Recomendación:** Opción A. Si se requiere la entidad `HistorialLaboral`, crearla como derivada y marcada como inferida, sin afirmar que las fechas son oficiales.
- La desaparición de una fila del Excel **no significa retiro**. Se debe conservar el último registro y marcar `vistoEnUltimaSync = false`, sin cambiar el estado.

### 6.5 Estado y tipo de persona

- No hay campo explícito. Los nombres de las hojas son solo pistas:
  - `ADM Activos`, `F. de Venta nómina`, `Relación Pasantes` → indicio de actividad.
  - `ADM Retirados`, `F.V Retirados` → indicio de retiro.
  - `Otros terceros` → tercero/contratista.
- 30 personas aparecen en ambos grupos, lo que invalida el uso de la hoja como estado único.
- **Recomendación:** guardar `categoriaOrigen` (conjunto de hojas donde aparece) y `estadoOrigen` (indicio), pero calcular el estado con reglas explícitas y revisión. No sobrescribir el estado de una persona por una sola aparición.

---

## 7. Riesgos de duplicidad

| Riesgo | Evidencia | Impacto | Tratamiento propuesto |
|---|---|---|---|
| Duplicados exactos | 8 pares idénticos en bruto (16 filas); 13 grupos tras normalizar (13 filas adicionales) | Declaraciones repetidas | Deduplicar por hash normalizado y registrar en revisión. |
| Misma cédula, varios nombres | 213 cédulas con más de una variante | Fichas duplicadas si se usa nombre | La cédula manda; guardar variantes y marcar. |
| Mismo nombre, varias cédulas | 26 nombres asociados a más de una cédula | Personas duplicadas si se corrige mal | No unir automáticamente; enviar a revisión. |
| Cédulas de 11+ dígitos | 16 filas: 14 de 11 dígitos y 2 cadenas de 12–13 caracteres con 10 dígitos | Persona inexistente o duplicada | Normalizar y enviar a revisión. |
| Cédulas con separadores/prefijos | `1104 934 798`, `Cc 1105674146`, `1021662114\|` | No se encuentra la persona | Normalizar; si queda inválida, revisión. |
| Cédulas de 9 dígitos | Varias hojas | Puede ser válida o error | No corregir; revisar si el nombre coincide con otra cédula. |
| Misma persona en varias hojas | 481 cédulas normalizadas (480 en bruto) | Fichas duplicadas | Consolidar por cédula. |
| Misma persona en activos y retirados | 30 cédulas | Estado incorrecto | No usar la hoja como estado; revisión. |
| Misma `(cédula, fecha)` en dos hojas | 41 coincidencias | Declaración duplicada | Comparar contenido; si no hay evidencia, revisión. |
| Filas desplazadas | 193 filas | Campos incorrectos, duplicados falsos | Detectar variante de layout; recuperar y marcar. |
| Filas incompletas | 110 en `1. Identificación` | Personas sin declaración o declaraciones sin datos | Crear persona y enviar declaración a revisión. |
| Fechas ambiguas | `2020-01-12` (3 filas), `1905-07-12`, años inconsistentes | Declaraciones en fecha equivocada | Revisión; no corregir sin evidencia. |
| Fórmulas externas | 3 celdas | Valores obsoletos o no reproducibles | Leer valor cacheado y marcar; no depender de la fórmula. |

### 7.1 Detalle de cédulas anómalas

**Cédulas de 11 dígitos (sospechosas):**

- `ADM Retirados`: 10949954963, 10102074356 (2 filas), 10005718170, 10061491683, 11105897113 (2 filas).
- `Relación Pasantes`: 10006177728, 11079746650, 11066332979.
- `F.V Retirados`: 11105556225, 11079974892.
- `Otros terceros`: 11002717591.
- `1. Identificación`: 11104703392.

**Cédulas no numéricas o con caracteres especiales:**

- `Relación Pasantes`: `T.I` (fila 180).
- `F.V Retirados`: `1021662114|` (fila 191).
- `Otros terceros`: `1104 934 798` (fila 289), `Cc 1105674146` (fila 321).

**Cadenas de 12–13 caracteres con 10 dígitos:**

- `Otros terceros`: `1104 934 798` (12 caracteres) y `Cc 1105674146` (13 caracteres). Ambas normalizan a 10 dígitos, pero se listan también como no numéricas.

**Posibles errores de un dígito / dígito faltante (pares de nombre igual):**

- 1110466053 / 1110466054 — MEDINA LOPERA JHOAN SEBASTIAN.
- 1110557248 / 1110557249 — ANGIE KATHERINE MURILLO.
- 1110513203 / 1110513205 — ESTEFANIA PRADA GOMEZ.
- 1110474526 / 1110474527 — JHONATAN STEVEN SCARPETTA TAPIERO.
- 1000686677 / 100686677 — JUAN SEBASTIAN RIVERA MORENO.
- 111058855 / 1110588755 — JULIAN DAVID RICO TORRES.
- 110476814 / 1110476814 — YENNY TATIANA LONDONO MALDONADO.
- 28553859 / 28553860 — LIZETH CIFUENTES PATINO.
- 1110508636 / 1110508637 — LINA MARCELA FIERRO SANCHEZ.
- 10061491683 / 1006149683 — SANTIAGO OSPINA TAFUR.
- 1106632979 / 11066332979 — LAURA JULIETH CASTRO CARDENAS.
- 1104 934 798 / 1104934798 — LAURA DANIELA CALDERON TRIANA.
- 1003814644 / 1005814644 — ESTEFANIA MORALES CALDERON.
- 1108998140 / 1108998190 — SAMANTA ELIZABETH BEDOYA ACHURI.
- 1007405698 / 1107405698 — DUBAN ESTEBAN MARIN QUINTERO.
- 1110581678 / 1110581679 — CRISTIAN ANDRES GONZALES LOPEZ.
- 55179363 / 55179364 — MARIA XIMENA GONZALEZ POSADA.
- 1088255717 / 1088255718 — YENNY CAROLINA MARTINEZ CAMPUZANO.
- 28951785 / 28955783 — EDITH JOHANNA ACOSTA ROJAS.
- 1104928617 / 1104938617 — MABEL SOFIA LEON ALVAREZ.
- 1104776260 / 1104776261 — JOSE RICARDO SUAREZ ORTIZ.
- 1234639534 / 1234639535 — HONEY DAYANA CEBALLOS MORENO.
- 1007831952 / 1007831953 — HEIMMY JULIETH FORERO MORENO.
- 1110548540 / 1110584540 — ANGIE KATHERINE TELLO ARTEAGA.
- 1110558778 / 1110558779 — PAOLA ALEXANDRA MORALES ALVAREZ.
- 28878951 / 28978951 — EDNA MAGALY ARCINIEGAS PEREZ.

> Estos pares **no deben unirse automáticamente**. Son candidatos a revisión. La app puede sugerir la coincidencia por nombre, pero la decisión debe ser humana.

### 7.2 Detalle de duplicados normalizados

| Hoja | Filas duplicadas | Observación |
|---|---|---|
| `ADM Activos` | 66/67, 359/360 | Idénticas. |
| `ADM Retirados` | 20/21 | Idénticas. |
| `F. de Venta nómina` | 1163/1164, 1186/1187 | Idénticas. |
| `F.V Retirados` | 1425/1540, 2696/2726, 2697/2727 | Idénticas. |
| `Otros terceros` | 706/713, 707/714, 708/717, 709/718, 710/719 | Iguales tras normalizar tipo, hora y espacios. |
| `Pasantes` | Ninguno | — |
| `1. Identificación` | Ninguno | — |

---

## 8. Estrategia de sincronización

### 8.1 Flujo propuesto

1. Adquirir un bloqueo exclusivo en PostgreSQL (`pg_try_advisory_lock` o tabla de bloqueo). Si no se obtiene, salir sin procesar.
2. Verificar que el archivo exista y sea legible.
3. Verificar estabilidad: tamaño, `mtime` y SHA-256 iguales en dos lecturas separadas por un intervalo corto. Si cambia, abortar y reintentar en el siguiente ciclo.
4. Detectar bloqueo o sincronización en curso:
   - Intentar abrir el archivo en modo lectura; capturar `EBUSY`, `EPERM`, `EACCES`.
   - Detectar archivos temporales típicos de Excel/OneDrive/Nextcloud (`~$`, `.tmp`, `.part`, `.lock`).
   - Si el archivo está bloqueado o incompleto, no procesar y registrar el error.
5. Leer el libro con `ExcelJS` (o `openpyxl` en el prototipo de diagnóstico) en modo lectura.
6. Validar las hojas esperadas y la fila de encabezado.
7. Detectar la variante de layout por fila:
   - Verificar que la columna de fecha esperada contenga una fecha válida.
   - Si no, probar las variantes desplazadas conocidas (+1, +2) y registrar `varianteLayout`.
   - Si no se puede determinar, enviar la fila a revisión y no inventar valores.
8. Normalizar cédulas, fechas, nombres, parentescos y campos `SI/NO`.
9. Comparar con PostgreSQL:
   - Persona nueva / existente.
   - Declaración nueva / existente / modificada.
   - Versión nueva si cambió el contenido.
10. Ejecutar upserts dentro de una transacción por lote.
11. Registrar `Sincronizacion` y `ErrorSincronizacion`.
12. Liberar el bloqueo.

### 8.2 Reglas de seguridad

- No ejecutar dos sincronizaciones simultáneas.
- No borrar información si el archivo no se puede leer.
- No reemplazar la última información válida por una lectura parcial.
- No interpretar la desaparición de una fila como retiro.
- No eliminar personas ni declaraciones.
- No modificar el archivo original.
- No escribir en el Excel.
- Registrar siempre el hash del archivo y el resultado de cada ejecución.
- Si una hoja cambia de estructura, no procesarla a ciegas: registrar error y revisión.

### 8.3 Idempotencia

- Para `1. Identificación`: `COD` es la llave idempotente.
- Para las demás hojas: `hashContenido` + `claveNatural` + `ocurrencia`.
- Si el hash no cambió, no crear versión ni actualizar fechas innecesariamente.
- Si el hash cambió pero la clave natural es la misma, crear versión.
- Si la clave natural cambió, no fusionar: revisar.

### 8.4 Detección de archivo bloqueado o incompleto

- Un archivo de Excel abierto por un usuario puede estar bloqueado o a medio guardar.
- Un archivo en carpeta virtual (OneDrive, Nextcloud, Dropbox) puede existir con tamaño 0 o parcial.
- Controles mínimos:
  - Tamaño mayor que un umbral mínimo.
  - Firma ZIP válida (los `.xlsx` son ZIP).
  - Al menos una hoja esperada.
  - Hash estable entre dos lecturas.
  - Tiempo de lectura máximo; si se excede, abortar.
- Si falla cualquiera, no procesar y reintentar en el siguiente ciclo.

### 8.5 Registro de errores

Cada error debe guardar:

- Hoja.
- Fila.
- Identificador detectado (cédula, `COD` o clave técnica).
- Descripción.
- Datos originales de la fila (JSON).
- Fecha.
- Estado de revisión.

---

## 9. Casos que requieren revisión manual

| Caso | Cantidad / ubicación | Acción propuesta |
|---|---:|---|
| Filas de `1. Identificación` sin fecha, marcador ni declarado | 110 | Crear persona; declaración en revisión o no crear declaración hasta completar. |
| Fechas `2020-01-12` ambiguas | 3 (cédula 28951116) | Revisar si es 12/01/2020 o 01/12/2020. |
| Fecha imposible `1905-07-12` | 1 (`F. de Venta` fila 1270) | Corregir con evidencia; no asumir. |
| Años inconsistentes con la fecha | 15 (1 en `ADM Activos`, 8 en `ADM Retirados`, 1 en `Pasantes`, 4 en `F. de Venta`, 1 en `F.V Retirados`); incluye años imposibles 20230 y 2029 | Derivar el año de la fecha; revisar la fila. |
| Fechas en texto o inválidas | 2 en `ADM Retirados`, 2 en `Pasantes`, 4 en `F. de Venta`, 17 en `F.V Retirados`, 1 en `Otros` | Parsear con formato explícito; las inválidas a revisión. |
| Filas con columnas desplazadas | 193 | Recuperar con variante detectada y marcar; si hay duda, revisión. |
| Duplicados exactos/normalizados | 13 grupos | Deduplicar y registrar; no crear declaraciones repetidas. |
| Pares nombre → varias cédulas | 26 | Revisión; no unir automáticamente. |
| Cédulas de 11 dígitos | 14 | Revisión; no truncar ni corregir sin evidencia. |
| Cédulas no numéricas | 4 | Revisión; normalizar prefijos/espacios cuando sea posible. |
| Personas en activos y retirados | 30 | Revisión de estado/reintegro. |
| Coincidencias `(cédula, fecha)` entre hojas | 41 | Comparar contenido; revisión si no hay evidencia. |
| `RELACIONÓ = SI` sin declarado | 3 en `ADM Retirados`, 1 en `Pasantes` | Revisión. |
| `RELACIONÓ = NO` con declarado | 4 en `ADM Activos`, 5 en `ADM Retirados`, 1 en `F. de Venta` | Revisión; parte puede ser desplazamiento. |
| Texto libre en campos estructurados | `RELACIONÓ`, `TIPO`, `IMPEDIMENTO`, `Q`, `S` | Guardar como texto; no forzar catálogo. |
| Valores numéricos en `TIPO DE CONFLICTO` | 60, 80, 100 en `ADM Retirados` | Revisión; probablemente son niveles de riesgo mal ubicados. |
| Fórmulas externas / `#REF!` | 3 celdas | Leer valor cacheado; marcar; no depender de la fórmula. |
| Cargos sin nivel de riesgo | 317 de 421 | Revisión o dejar sin clasificación. |
| `NO. CARPETA` con variantes | `FORMS`, `FORM`, `FORMATO`, `fORMS`, `FPRMS`, `CARPETA 1 RETIR`, etc. | Normalizar catálogo; no usar como llave. |

---

## 10. Perfil estadístico

### 10.1 Filas y personas por hoja

| Hoja | Filas | Cédulas distintas | Grupos `(cédula, fecha)` | Grupos con múltiples filas |
|---|---:|---:|---:|---:|
| `ADM Activos` | 1.031 | 223 | 920 | 96 |
| `ADM Retirados` | 708 | 343 | 600 | 68 |
| `Relación Pasantes` | 241 | 237 | 239 | 2 |
| `F. de Venta nómina` | 2.365 | 843 | 2.293 | 69 |
| `F.V Retirados` | 2.723 | 2.055 | 2.575 | 96 |
| `Otros terceros` | 1.043 | 966 | 1.006 | 37 |
| `1. Identificación` | 335 | 310 | 311 | 20 |
| **Total** | **8.446** | **4.488 en bruto / 4.486 normalizadas** | — | — |

### 10.2 Distribución de longitud de cédula

| Hoja | 6 | 7 | 8 | 9 | 10 | 11 | Sin dígitos | Vacías |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `ADM Activos` | 0 | 17 | 254 | 0 | 760 | 0 | 0 | 0 |
| `ADM Retirados` | 2 | 9 | 128 | 7 | 555 | 7 | 0 | 0 |
| `Pasantes` | 0 | 2 | 2 | 4 | 228 | 3 | 1 (`T.I`) | 1 |
| `F. de Venta nómina` | 0 | 27 | 1.072 | 0 | 1.266 | 0 | 0 | 0 |
| `F.V Retirados` | 0 | 16 | 446 | 6 | 2.250 | 2 | 0 | 3 |
| `Otros terceros` | 0 | 27 | 309 | 4 | 701 | 1 | 0 | 1 |
| `1. Identificación` | 0 | 5 | 137 | 0 | 192 | 1 | 0 | 0 |

> La tabla cuenta dígitos después de normalizar. En Colombia son válidas cédulas de 6 a 10 dígitos; las de 11 son anomalías y las de 9 pueden ser válidas (solo se marcan si el nombre coincide con otra cédula). Hay 4 filas no numéricas: 3 normalizan a 10 dígitos (`1021662114|`, `1104 934 798`, `Cc 1105674146`) y `T.I` queda sin dígitos.

### 10.3 Distribución por año (fechas válidas)

| Hoja | 2020 | 2021 | 2022 | 2023 | 2024 | 2025 | 2026 | Otros |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `ADM Activos` | 51 | 68 | 77 | 217 | 69 | 299 | 250 | 0 |
| `ADM Retirados` | 95 | 77 | 114 | 215 | 96 | 33 | 0 | 0 |
| `Pasantes` | 0 | 0 | 1 | 39 | 54 | 76 | 69 | 0 |
| `F. de Venta nómina` | 61 | 212 | 290 | 859 | 78 | 35 | 818 | 1 (1905) |
| `F.V Retirados` | 30 | 467 | 470 | 837 | 468 | 316 | 0 | 0 |
| `Otros terceros` | 0 | 0 | 0 | 0 | 0 | 459 | 582 | 0 |
| `1. Identificación` | 26 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |

> Los conteos de `ADM Retirados` y `F.V Retirados` no incluyen las fechas de los bloques desplazados. Al recuperarlos, aparecen fechas de 2026 en ambos. En `1. Identificación` solo se cuentan los 26 valores `datetime`; las 199 fechas en texto `dd/mm/yyyy` no se incluyen en esta tabla.

### 10.4 Cobertura de la tabla de riesgo

- 117 filas de cargo, 115 cargos distintos.
- 421 cargos distintos en hojas de personas (normalizados).
- 104 coinciden; 317 no tienen nivel de riesgo en la tabla.
- La tabla no cubre la mayoría de los cargos operativos/comerciales.

---

## 11. Decisiones confirmadas

Las siguientes decisiones fueron confirmadas por el usuario antes de iniciar la Fase 1. Son de obligatorio cumplimiento en el diseño y en la implementación.

| # | Tema | Decisión | Implicación directa |
|---|---|---|---|
| 1 | Granularidad de la declaración | **Una fila = una declaración** | Cada fila de las 7 hojas se conserva como `Declaracion` con `datosDeclaracion` en JSON. La vista de formulario se agrupa en la interfaz sin fusionar registros. |
| 2 | Historial laboral | **Línea de tiempo derivada** | No se inventan fechas de ingreso/retiro. El historial es una vista derivada de cargo/proceso/fecha de las declaraciones. No se crea una entidad con fechas laborales oficiales. |
| 3 | Ambigüedades de datos | **Recuperar y deduplicar con auditoría** | Recuperar las 193 filas desplazadas guardando `varianteLayout`; deduplicar los 13 grupos; normalizar cédulas sin corregir dígitos; todo queda marcado y revisable. |
| 4 | Filas incompletas y estado | **Persona + declaración pendiente** | Las 110 filas de `1. Identificación` generan persona y una `Declaracion` con estado `PENDIENTE_REVISION` usando su `COD`. La hoja de origen es solo un indicio de estado, nunca el estado oficial. |
| 5 | Valoración al riesgo | **No usar por ahora** | La tabla queda fuera del alcance inicial. No se usa para clasificar personas ni declaraciones en Fase 1 ni en la primera versión funcional. |

### 11.1 Reglas derivadas de la decisión 1

- `1. Identificación`: llave de declaración = `COD`.
- Otras seis hojas: llave técnica = `hojaOrigen` + `cedulaNormalizada` + `fechaNormalizada` + `nombreDeclarado` + `cargoDeclarado` + `tipoConflicto` + `ocurrencia`.
- Si una fila cambia, se crea una nueva `VersionDeclaracion`; nunca se sobrescribe ni se elimina.
- Un formulario con varios declarados se muestra agrupado en la UI, pero se almacena como varias declaraciones.

### 11.2 Reglas derivadas de la decisión 2

- No existen campos `fechaIngreso`, `fechaRetiro` ni periodos laborales en la base de datos.
- La línea de tiempo se consulta ordenando declaraciones por fecha y mostrando cargo/proceso/municipio de cada una.
- La desaparición de una fila del Excel se registra como `vistoEnUltimaSync = false`, nunca como retiro.

### 11.3 Reglas derivadas de la decisión 3

- Detección de variantes de layout por fila: normal, `+1` y `+2`.
- Cada fila recuperada conserva `varianteLayout` y `datosCrudos`.
- Duplicados: se conserva una declaración y se registra el auditoría el `hash` y las filas originales.
- Cédulas: se normalizan espacios, puntos, guiones y prefijos; no se corrigen dígitos. Las 26 sugerencias por nombre van a revisión.
- Las 30 personas en activos y retirados van a revisión de estado.

### 11.4 Reglas derivadas de la decisión 4

- Se crea la persona aunque la declaración esté incompleta.
- La declaración pendiente guarda el `COD` y no inventa fecha, marcador ni declarado.
- `categoriaOrigen` y `estadoOrigen` se guardan como indicios, nunca como estado oficial.

### 11.5 Reglas derivadas de la decisión 5

- No se importa ni se usa `Valoración al riesgo` en esta versión.
- La hoja se ignora durante la sincronización y no genera datos en la base de datos.
- Podrá incorporarse en una fase posterior si el usuario lo solicita.

---

## 12. Conclusión de la fase

El Excel es procesable, pero no es una fuente limpia. La estrategia correcta no es “leer y volcar”, sino:

1. Leer con detección de variantes de layout.
2. Normalizar sin corregir a ciegas.
3. Consolidar personas por cédula.
4. Crear declaraciones con llave estable y versionado.
5. Enviar a revisión todo lo ambiguo.
6. No borrar nada ante errores.
7. No modificar el Excel.

Con las decisiones de la sección 11 confirmadas, se puede pasar a la **Fase 1 — Diseño de arquitectura** y luego a la **Fase 2 — Modelo de base de datos**.

---

## Anexo A. Cómo reproducir este diagnóstico

El análisis se hizo con Python 3.14 y `openpyxl 3.1.5`, en modo lectura:

```python
import openpyxl
wb = openpyxl.load_workbook(RUTA_EXCEL, data_only=True)
for ws in wb.worksheets:
    print(ws.title, ws.max_row, ws.max_column, ws.sheet_state)
```

Los conteos de duplicados, longitudes de cédula, fechas y grupos se obtuvieron normalizando los valores y agrupando por las llaves indicadas. El hash SHA-256 del archivo permite verificar que la fuente no cambió durante el análisis.

## Anexo B. Glosario de hojas

| Nombre | Interpretación funcional propuesta |
|---|---|
| `Hoja3` | Resumen de conteos. No es fuente. |
| `ADM Activos` | Declaraciones de personal administrativo indicado como activo. |
| `ADM Retirados` | Declaraciones de personal administrativo indicado como retirado. |
| `Relación Pasantes, Practicantes` | Declaraciones de pasantes/practicantes. |
| `F. de Venta nómina` | Declaraciones de fuerza de venta en nómina. |
| `F.V Retirados` | Declaraciones de fuerza de venta retirada. |
| `Otros terceros` | Declaraciones de terceros/contratistas. |
| `Valoración al riesgo` | Tabla de referencia cargo → nivel de riesgo. |
| `1. Identificación` | Matriz histórica con `COD` único; mezcla personas con y sin conflicto. |

> “Interpretación funcional propuesta” no es una verdad confirmada. Los nombres de las hojas son indicios; el estado real debe validarse con las reglas que se acuerden en la sección 11.
