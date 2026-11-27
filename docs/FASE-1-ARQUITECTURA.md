# FASE 1 — Diseño de arquitectura

**Proyecto:** Identificación y seguimiento de conflictos de interés  
**Fase anterior:** Fase 0 — Diagnóstico (`docs/FASE-0-DIAGNOSTICO.md`)  
**Fecha:** 2026-11-26  
**Estado:** Diseño terminado. Aún no se ha creado código, esquema de base de datos ni dependencias.

---

## 0. Objetivo de la fase

Definir la arquitectura general del aplicativo antes de escribir código, garantizando que:

1. El Excel siga siendo la **fuente oficial de solo lectura**.
2. La sincronización sea **segura, idempotente y auditable**.
3. Los datos ambiguos **no se pierdan ni se corrijan a ciegas**.
4. La interfaz permita **consultar, filtrar, graficar y revisar** la información.
5. El diseño respete las decisiones confirmadas en la Fase 0.

---

## 1. Decisiones confirmadas que gobiernan el diseño

| # | Decisión | Restricción resultante |
|---|---|---|
| 1 | **Una fila = una declaración** | Cada fila de las 7 hojas se persiste como una `Declaracion` con `datosDeclaracion` en JSON. No se agrupan filas al guardar. |
| 2 | **Línea de tiempo derivada** | No existe entidad `HistorialLaboral` con fechas de ingreso/retiro. El historial se calcula ordenando declaraciones por fecha. |
| 3 | **Recuperar y deduplicar con auditoría** | Se recuperan las 193 filas desplazadas, se deduplican los 13 grupos y se normalizan cédulas; todo queda marcado y registrado. |
| 4 | **Persona + declaración pendiente** | Las 110 filas incompletas de `1. Identificación` crean persona y una declaración `PENDIENTE_REVISION`. La hoja nunca define el estado oficial. |
| 5 | **No usar `Valoración al riesgo` por ahora** | La hoja se ignora en la sincronización y no genera datos. Podrá incorporarse en una fase posterior. |

Estas decisiones son **entrada obligatoria** de la Fase 2 (modelo de datos) y de la Fase 3 (backend).

---

## 2. Principios arquitectónicos

1. **Excel inmutable.** El único componente que lo abre es `sync-worker`, en modo lectura. Nadie escribe, renombra ni elimina el archivo.
2. **Una fuente de verdad.** PostgreSQL es la fuente de verdad consultable; el Excel es la fuente de verdad administrativa.
3. **Sin destrucción.** No hay `DELETE` lógico ni físico de personas, declaraciones ni versiones. La ausencia de una fila se marca, nunca se interpreta como retiro.
4. **Todo lo ambiguo va a revisión.** Cédulas inválidas, duplicados, filas desplazadas no recuperables, cruces entre hojas y personas en activos/retirados generan registros de revisión.
5. **Idempotencia.** Ejecutar la sincronización dos veces con el mismo archivo no duplica datos ni crea versiones nuevas.
6. **Trazabilidad.** Cada dato normalizado o corregido conserva su valor crudo y la razón del cambio.
7. **Separación de responsabilidades.** UI, API, sincronización y acceso a datos son procesos distintos.
8. **Tipos compartidos.** Los contratos entre paquetes viven en `packages/shared`.

---

## 3. Stack tecnológico confirmado

| Capa | Tecnología | Uso |
|---|---|---|
| Frontend | React + TypeScript + Vite | SPA administrativa. |
| Estilos | Tailwind CSS | Diseño responsive y consistente. |
| Iconografía | Lucide | Iconos de la interfaz. |
| Backend | NestJS + TypeScript | API REST. |
| ORM | Prisma | Acceso a PostgreSQL y migraciones. |
| Base de datos | PostgreSQL | Persistencia. |
| Sincronización | `sync-worker` con ExcelJS + Prisma | Lectura del Excel y carga a PostgreSQL. |
| Monorepo | npm workspaces (o equivalente) | Organización de paquetes. |

> No se incorporan librerías adicionales sin autorización. Para el cliente HTTP se usa `fetch` nativo encapsulado en `packages/shared`/frontend.

---

## 4. Estructura del monorepo

```text
conflictos-interes/
├── apps/
│   ├── frontend/          # React + Vite + Tailwind + Lucide
│   ├── backend/           # NestJS + Prisma + PostgreSQL (API REST)
│   └── sync-worker/       # NestJS standalone + ExcelJS (lectura del Excel)
├── packages/
│   └── shared/            # Tipos, DTOs, constantes y funciones de normalización
├── prisma/
│   ├── schema.prisma      # Modelo de datos (Fase 2)
│   ├── migrations/        # Migraciones (Fase 2)
│   └── seed.ts            # Datos de catálogo, si aplica
├── docs/
│   ├── FASE-0-DIAGNOSTICO.md
│   └── FASE-1-ARQUITECTURA.md
├── .env.example
├── package.json
└── tsconfig.base.json
```

### 4.1 Reglas de dependencia entre paquetes

- `frontend` → depende de `packages/shared` (tipos/DTO), nunca de Prisma ni de ExcelJS.
- `backend` → depende de `packages/shared` y de `prisma` (cliente generado).
- `sync-worker` → depende de `packages/shared`, `prisma` y `ExcelJS`.
- `packages/shared` → **no depende** de ninguna app, de Prisma ni de ExcelJS.
- `prisma` → solo define esquema y migraciones; no importa código de las apps.

---

## 5. Diagrama de componentes

```text
  ┌──────────────────────────────┐
  │ Excel FR-SG-93 (.xlsx)       │  SOLO LECTURA
  │ 9 hojas / 8.446 filas        │  hash + mtime
  └──────────────┬───────────────┘
                 │ ExcelJS (data_only)
                 ▼
  ┌──────────────────────────────┐
  │ apps/sync-worker             │
  │ - lock exclusivo             │
  │ - detección de layout        │
  │ - normalización              │
  │ - deduplicación              │
  │ - versionado                 │
  └──────────────┬───────────────┘
                 │ Prisma (upsert transaccional)
                 ▼
  ┌──────────────────────────────┐
  │ PostgreSQL                   │
  │ Persona, Declaracion,        │
  │ VersionDeclaracion, Revision,│
  │ Sincronizacion, Auditoria    │
  └──────────────┬───────────────┘
                 │ Prisma
                 ▼
  ┌──────────────────────────────┐
  │ apps/backend (NestJS)        │
  │ REST / JSON                  │
  │ Personas, Declaraciones,     │
  │ Revisiones, Sincronización   │
  └──────────────┬───────────────┘
                 │ fetch
                 ▼
  ┌──────────────────────────────┐
  │ apps/frontend (React)        │
  │ Inicio, Personas, Fichas,    │
  │ Declaraciones, Historial,    │
  │ Bandeja de revisión          │
  └──────────────────────────────┘
```

---

## 6. Responsabilidades por componente

### 6.1 `apps/sync-worker`

- Único componente autorizado para leer el Excel.
- Carga el archivo con ExcelJS en modo lectura (`data_only`).
- Verifica estabilidad del archivo: tamaño, `mtime` y SHA-256 en dos lecturas.
- Adquiere un bloqueo exclusivo en PostgreSQL (`pg_try_advisory_lock`) antes de procesar.
- Lee cada hoja de personas con detección de variante de layout:
  - `normal` (columnas estándar).
  - `shift+1` (`ADM Retirados` filas 638–712).
  - `shift+2` (`F.V Retirados` filas 1367–1368 y 2614–2727).
- Normaliza cédulas, fechas, nombres, parentescos y marcadores `SI/NO`.
- Deduplica los 13 grupos con `hashContenido`.
- Crea o actualiza `Persona`, `Declaracion` y `VersionDeclaracion`.
- Registra `Revision` para cada caso ambiguo.
- Registra `Sincronizacion` y `ErrorSincronizacion`.
- Libera el bloqueo siempre, incluso si falla.
- Se ejecuta cada 60 segundos mediante `setInterval` dentro de un contexto standalone de NestJS.

### 6.2 `apps/backend`

- Expone una API REST sobre PostgreSQL usando Prisma.
- No lee Excel ni contiene lógica de sincronización.
- Módulos previstos:
  - `HealthModule`
  - `PersonasModule`
  - `DeclaracionesModule`
  - `RevisionesModule`
  - `SincronizacionModule`
- Servicios:
  - Búsqueda y filtros de personas.
  - Consulta de declaraciones por persona.
  - Construcción de la línea de tiempo derivada.
  - Gestión de la bandeja de revisión.
  - Consulta del historial de sincronizaciones y errores.
- DTOs y respuestas tipadas desde `packages/shared`.

### 6.3 `apps/frontend`

- SPA con React + Vite + Tailwind + Lucide.
- Vistas previstas:
  - `Inicio`: bienvenida y accesos rápidos.
  - `Personas`: listado, búsqueda y filtros.
  - `FichaPersona`: datos consolidados y declaraciones.
  - `Historial`: línea de tiempo derivada.
  - `Declaraciones`: listado global con filtros.
  - `Bandeja de revisión`: casos ambiguos con datos crudos.
  - `Sincronización`: estado, última ejecución y errores.
- El cliente HTTP se encapsula en un módulo único con `fetch`.
- No accede directamente a PostgreSQL ni al Excel.

### 6.4 `packages/shared`

- Tipos TypeScript compartidos: `Persona`, `Declaracion`, `Revision`, `Sincronizacion`.
- DTOs de requests/responses.
- Constantes: nombres de hojas, columnas por variante de layout, catálogos `SI/NO`, valores `N/A`.
- Funciones puras de normalización:
  - `normalizeCedula`
  - `normalizeFecha`
  - `normalizeTexto`
  - `computeHashContenido`
  - `computeClaveNatural`
- No depende de NestJS, React, Prisma ni ExcelJS.

### 6.5 `prisma`

- `schema.prisma` con los modelos definidos en Fase 2.
- Migraciones versionadas.
- Cliente Prisma generado y consumido por backend y worker.
- Seed opcional para catálogos (por ejemplo, estados de revisión).

---

## 7. Flujo de datos extremo a extremo

```text
1. Usuario administrativo actualiza el Excel.
2. sync-worker despierta (cada 60 s).
3. Verifica hash/mtime estables y bloqueo disponible.
4. Lee las 7 hojas de personas con ExcelJS.
5. Detecta variante de layout por fila.
6. Normaliza valores.
7. Calcula hash y clave natural.
8. Consulta PostgreSQL:
   - Persona por cédula normalizada.
   - Declaración por clave natural.
   - ¿Existe versión con ese hash?
9. Decide:
   - Nueva → INSERT.
   - Igual → no-op.
   - Modificada → INSERT en VersionDeclaracion + UPDATE control.
   - Ambigua → INSERT en Revision.
10. Registra Sincronizacion y libera bloqueo.
11. Usuario abre la SPA.
12. Backend consulta PostgreSQL y devuelve JSON.
13. Frontend muestra fichas, declaraciones, historial y gráficos.
```

---

## 8. Contratos entre componentes

### 8.1 Excel → `sync-worker`

- Ruta configurable por variable de entorno `EXCEL_PATH`.
- Valor por defecto: `/home/juandg/Descargas/0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx`.
- Permisos: solo lectura.
- Hojas obligatorias: `ADM Activos`, `ADM Retirados`, `Relación Pasantes, Practicantes`, `F. de Venta nómina`, `F.V Retirados`, `Otros terceros`, `1. Identificación`.
- Hojas ignoradas: `Hoja3`, `Valoración al riesgo`.

### 8.2 `sync-worker` → PostgreSQL

- Escritura exclusiva mediante Prisma.
- Transacción por lote de hoja.
- Bloqueo exclusivo mediante `pg_try_advisory_lock`.
- Nunca `DELETE`.
- Nunca escribe en `Valoración al riesgo`.

### 8.3 PostgreSQL → `backend` → `frontend`

- REST/JSON.
- Respuestas paginadas para listados.
- Filtros por cédula, nombre, hoja de origen, fecha, estado de revisión.
- La línea de tiempo se calcula en backend y se entrega como un arreglo ordenado por fecha.

### 8.4 Endpoints previstos (se detallan en Fase 3)

| Método | Ruta | Propósito |
|---|---|---|
| `GET` | `/health` | Estado del servicio. |
| `GET` | `/personas` | Listado filtrable. |
| `GET` | `/personas/:id` | Ficha consolidada. |
| `GET` | `/personas/:id/declaraciones` | Declaraciones de la persona. |
| `GET` | `/personas/:id/historial` | Línea de tiempo derivada. |
| `GET` | `/declaraciones` | Listado global. |
| `GET` | `/revisiones` | Bandeja de revisión. |
| `PATCH` | `/revisiones/:id` | Resolución manual de un caso. |
| `GET` | `/sincronizaciones` | Historial de ejecuciones. |

> La resolución de revisiones requiere auditoría; el endpoint `PATCH` debe registrar quién, cuándo y qué cambió. La autenticación se definirá en una fase posterior si se requiere.

---

## 9. Estrategia de sincronización

### 9.1 Programación

- Intervalo: 60 segundos.
- Fuente del intervalo: `setInterval` en el worker.
- Un solo worker activo por despliegue.
- Si se necesitan múltiples réplicas, el bloqueo de PostgreSQL garantiza que solo una procese.

### 9.2 Bloqueo

- `pg_try_advisory_lock(hashtext('conflictos-interes-sync'))`.
- Si no se obtiene, el ciclo termina sin error y se reintenta en 60 s.
- El bloqueo se libera en un bloque `finally`.

### 9.3 Estabilidad del archivo

- Verificar que el tamaño sea mayor que un umbral mínimo.
- Verificar firma ZIP válida.
- Calcular SHA-256 dos veces con intervalo corto; si cambia, abortar.
- Detectar archivos temporales (`~$`, `.tmp`, `.part`, `.lock`).
- Si Excel está abierto y bloqueado, abortar sin borrar datos previos.

### 9.4 Idempotencia y versionado

| Situación | Acción |
|---|---|
| Mismo hash y misma clave natural | No-op. |
| Hash distinto, misma clave natural | Nueva `VersionDeclaracion`. |
| Clave natural nueva | Nueva `Declaracion`. |
| Fila ambigua | `Revision` + conservar datos crudos. |
| Fila desapareció del Excel | `vistoEnUltimaSync = false`. Sin delete ni cambio de estado. |

### 9.5 Reglas especiales aplicadas

- `1. Identificación`: usa `COD` como llave. Las 110 filas incompletas se crean con estado `PENDIENTE_REVISION`.
- Otras hojas: clave natural compuesta + `ocurrencia`.
- Filas desplazadas: se recuperan y guardan con `varianteLayout`.
- Duplicados: se conserva una fila; las demás se registran en auditoría.
- Cédulas: solo se normalizan espacios/prefijos; no se corrigen dígitos.
- Cruces `(cédula, fecha)` entre hojas: no se fusionan; se registran para revisión.
- 30 personas en activos y retirados: se registran para revisión de estado.
- `Valoración al riesgo`: se omite.

---

## 10. Manejo de errores, auditoría y revisión

### 10.1 Clasificación de errores

| Tipo | Ejemplo | Acción |
|---|---|---|
| Bloqueo del archivo | Excel abierto por usuario | Abortar ciclo, reintentar. |
| Archivo inestable | Hash cambió durante lectura | Abortar ciclo, reintentar. |
| Hoja faltante | Se renombró una hoja | Error de sincronización, no procesar esa hoja. |
| Fila ambigua | Cédula inválida, fecha imposible | `Revision` con datos crudos. |
| Fórmula externa | `#REF!`, vínculo a `[1]Hoja 1` | Leer valor cacheado y marcar. |
| Duplicado | Hash repetido | Deduplicar y auditar. |
| Desplazamiento | Variante `+1`/`+2` | Recuperar y marcar `varianteLayout`. |

### 10.2 Auditoría

Toda acción automática sobre datos cuestionables debe registrar:

- `hojaOrigen`
- `filaOrigen`
- `claveNatural` o `COD`
- `accion` (`NORMALIZAR`, `RECUPERAR_LAYOUT`, `DEDUPLICAR`, `CREAR_REVISION`)
- `valorCrudo` (JSON)
- `valorFinal` (JSON)
- `razon`
- `sincronizacionId`
- `fecha`

### 10.3 Bandeja de revisión

La bandeja muestra:

- Cédula/nombre detectados.
- Hoja y fila de origen.
- Datos crudos.
- Datos normalizados.
- Motivo de la revisión.
- Estado (`PENDIENTE`, `RESUELTO`, `DESCARTADO`).

La resolución manual nunca elimina la fila original ni el registro de auditoría.

---

## 11. Seguridad

1. El Excel se monta con permisos de solo lectura para el worker.
2. No se registran rutas de Windows ni credenciales en logs.
3. Variables sensibles (cadena de conexión, ruta del Excel) se leen de `.env`, nunca del código.
4. No se exponen datos del Excel directamente como archivos descargables por la API.
5. La API devuelve solo los campos necesarios para la vista solicitada.
6. La resolución de revisiones requiere registro de auditoría.
7. No se modifica ni se elimina el archivo original bajo ninguna circunstancia.

---

## 12. Requisitos no funcionales

| Requisito | Enfoque |
|---|---|
| Robustez | Ante cualquier error, se conserva el último estado válido. Nunca se aplica una lectura parcial. |
| Concurrencia | Un solo ciclo de sincronización activo mediante advisory lock. |
| Trazabilidad | Hash del Excel, `Sincronizacion`, `ErrorSincronizacion` y `Auditoria` por ciclo. |
| Rendimiento | Upserts por lote de hoja; índices en cédula, fecha y clave natural (Fase 2). |
| Observabilidad | Logs estructurados por ciclo con `sincronizacionId`. |
| Escalabilidad | Procesos separados; el worker puede ejecutarse en otra instancia. |
| Mantenibilidad | Tipos y normalizaciones centralizados en `packages/shared`. |
| Compatibilidad | El Excel se lee con ExcelJS; se ignoran fórmulas y se usan valores cacheados. |

---

## 13. Verificación de la fase

Antes de pasar a la Fase 2 se verifica:

- [x] Las 5 decisiones de la Fase 0 están reflejadas.
- [x] El stack coincide con el obligatorio.
- [x] El monorepo contiene `apps/frontend`, `apps/backend`, `apps/sync-worker`, `packages/shared` y `prisma`.
- [x] El Excel solo es leído por `sync-worker`.
- [x] `Valoración al riesgo` queda fuera del alcance.
- [x] No se crea entidad `HistorialLaboral` con fechas laborales.
- [x] No se fusionan declaraciones entre hojas sin revisión.
- [x] Se define bloqueo exclusivo y control de hash.
- [x] Se definen las rutas REST base.
- [x] No se ha creado código, dependencias ni base de datos.

**Resultado:** Fase 1 completa.

---

## 14. Próxima fase

**Fase 2 — Modelo de base de datos**

Incluirá:

- `schema.prisma` con los modelos `Persona`, `Declaracion`, `VersionDeclaracion`, `Revision`, `Sincronizacion`, `ErrorSincronizacion` y `Auditoria`.
- Índices para cédula, fecha, clave natural y estado de revisión.
- Enums para estados de declaración y revisión.
- Campos JSON para datos crudos y normalizados.
- Reglas de integridad: sin borrado, con versión y con trazabilidad.
- Migración inicial.

---

> Nota: esta fase es solo diseño. No se ha ejecutado `npm install`, no se ha creado `package.json` y no se ha conectado a PostgreSQL.
