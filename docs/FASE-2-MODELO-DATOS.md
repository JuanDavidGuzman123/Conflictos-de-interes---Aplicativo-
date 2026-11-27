# FASE 2 — Modelo de datos

**Proyecto:** Identificación y seguimiento de conflictos de interés  
**Fases anteriores:** Fase 0 (diagnóstico) y Fase 1 (arquitectura)  
**Archivo generado:** `prisma/schema.prisma`  
**Fecha:** 2026-11-26  
**Estado:** Modelo definido y validado con Prisma 6.19.3. Sin migración ni conexión a PostgreSQL todavía.

---

## 0. Objetivo de la fase

Traducir las decisiones de las fases anteriores a un esquema de PostgreSQL con Prisma que:

1. Consolide personas por cédula sin borrar variantes.
2. Persista **una fila del Excel = una declaración**.
3. Conserve versiones cuando una declaración cambia.
4. Registre anomalías en una bandeja de revisión sin descartar datos.
5. Audite toda normalización, deduplicación o recuperación automática.
6. Registre cada ejecución del sincronizador.
7. No cree fechas laborales inventadas ni use la tabla de valoración de riesgo.

---

## 1. Decisiones aplicadas al modelo

| Decisión | Implementación en el esquema |
|---|---|
| Una fila = una declaración | `Declaracion` con `datosDeclaracion Json`, `datosCrudos Json`, `claveNatural`, `hashContenido`, `ocurrencia` y `filaOrigen`. |
| Línea de tiempo derivada | No existe modelo `HistorialLaboral`. El historial se calcula desde `Declaracion.fechaDeclaracion`, `cargoDeclarante`, `proceso` y `municipio`. |
| Recuperar y deduplicar con auditoría | `Declaracion.varianteLayout`, `Auditoria`, `Revision` y `Sincronizacion.duplicadosDetectados`. |
| Persona + declaración pendiente | `Declaracion.estadoDeclaracion = PENDIENTE_REVISION` para las 110 filas sin fecha/marcador/declarado. |
| No usar `Valoración al riesgo` | No hay campo `nivelRiesgo` ni entidad de riesgo. La hoja se ignora. |

---

## 2. Modelo entidad-relación

```text
Persona 1 ─────< Declaracion 1 ─────< VersionDeclaracion
   │                   │
   │                   └──────< Revision
   │                   └──────< Auditoria
   └──────< Revision
   └──────< Auditoria

Sincronizacion 1 ─────< ErrorSincronizacion
       │
       ├──────< Revision
       ├──────< VersionDeclaracion
       └──────< Auditoria
```

**Regla de oro:** no hay operaciones `DELETE` en la lógica de negocio. Todas las relaciones usan `onDelete: Restrict`.

---

## 3. Modelos

### 3.1 `Persona`

Ficha consolidada por cédula normalizada.

| Campo | Tipo | Propósito |
|---|---|---|
| `id` | `String @id @default(cuid())` | Identificador técnico estable. |
| `cedulaNormalizada` | `String?` | Cédula con espacios, puntos, guiones y prefijos removidos. Puede ser nula en casos inválidos. |
| `cedulaCruda` | `String?` | Primer valor exacto encontrado en el Excel. |
| `nombres` | `String[]` | Todas las variantes de nombre detectadas. |
| `nombreCanonical` | `String?` | Nombre elegido para mostrar; si hay duda, queda en revisión. |
| `cargoActual` | `String?` | Último cargo derivado de las declaraciones; es derivado, no oficial. |
| `tipoPersona` | `String?` | Indicio de tipo de persona. Nunca se usa como verdad absoluta. |
| `categoriaOrigen` | `HojaOrigen[]` | Conjunto de hojas donde aparece la persona. |
| `estadoOrigen` | `String?` | Indicio de estado según las hojas. |
| `estadoOficial` | `String?` | Estado confirmado por revisión. **Nunca se asigna automáticamente desde la hoja.** |
| `vistoEnUltimaSync` | `Boolean` | `false` si no apareció en la última sincronización. No implica retiro. |

### 3.2 `Declaracion`

Una fila de una hoja de personas.

| Campo | Tipo | Propósito |
|---|---|---|
| `id` | `String @id @default(cuid())` | Identificador técnico. |
| `personaId` | `String` | Relación con `Persona`. |
| `codigo` | `String? @unique` | `COD` de `1. Identificación`; nulo en las otras hojas. |
| `hojaOrigen` | `HojaOrigen` | Hoja de la que viene la fila. |
| `filaOrigen` | `Int?` | Fila exacta del Excel. |
| `numeroCarpeta` | `String?` | Valor de `NO. CARPETA`; no es llave. |
| `cedulaDeclarante`, `nombreDeclarante`, `cargoDeclarante` | `String?` | Datos del declarante. |
| `proceso`, `subproceso`, `municipio` | `String?` | Ubicación organizacional declarada. |
| `fechaDeclaracion` | `DateTime?` | Fecha normalizada; nula si es inválida o está ausente. |
| `anioDeclarado` | `Int?` | Año leído del Excel; se conserva aunque sea inconsistente. |
| `relacionoConflicto` | `String?` | `SI`, `NO`, variantes o texto libre. |
| `nombreDeclarado`, `cedulaDeclarado`, `cargoDeclarado` | `String?` | Datos de la persona relacionada. |
| `tipoConflicto` | `String?` | En la práctica guarda el parentesco. |
| `impedimento` | `String?` | Valor de `¿DECLARACIÓN DE IMPEDIMENTO?`. |
| `sitioVenta`, `existeConflicto`, `medicion` | `String?` | Campos exclusivos de `1. Identificación`. |
| `claveNatural` | `String` | Llave estable para idempotencia. En `1. Identificación` es `COD:<codigo>`. |
| `hashContenido` | `String` | Hash de la fila normalizada. |
| `ocurrencia` | `Int` | Consecutivo para filas con la misma clave natural. |
| `varianteLayout` | `String?` | `NORMAL`, `SHIFT_PLUS_1`, `SHIFT_PLUS_2` o similar. |
| `estadoDeclaracion` | `EstadoDeclaracion` | `VALIDA` o `PENDIENTE_REVISION`. |
| `vistoEnUltimaSync` | `Boolean` | `false` si la fila desapareció del Excel. |
| `datosCrudos` | `Json` | Fila original tal como se leyó. |
| `datosDeclaracion` | `Json` | Fila normalizada. |

### 3.3 `VersionDeclaracion`

Historial de cambios de una declaración.

| Campo | Tipo | Propósito |
|---|---|---|
| `declaracionId` | `String` | Declaración a la que pertenece. |
| `numeroVersion` | `Int` | Consecutivo por declaración. |
| `hashContenido` | `String` | Hash de esa versión. |
| `datosDeclaracion` | `Json` | Copia de los datos normalizados en esa versión. |
| `motivo` | `String?` | Razón del cambio. |
| `sincronizacionId` | `String?` | Ciclo que generó la versión. |

### 3.4 `Revision`

Bandeja de revisión de casos ambiguos.

| Campo | Tipo | Propósito |
|---|---|---|
| `tipoRevision` | `TipoRevision` | Categoría del problema detectado. |
| `estado` | `EstadoRevision` | `PENDIENTE`, `RESUELTO` o `DESCARTADO`. |
| `hojaOrigen`, `filaOrigen` | `HojaOrigen?`, `Int?` | Ubicación del problema. |
| `cedulaDetectada`, `codigoDetectado` | `String?` | Identificadores detectados. |
| `personaId`, `declaracionId` | `String?` | Registros relacionados, si ya existen. |
| `motivo` | `String` | Explicación legible. |
| `datosCrudos` | `Json` | Datos originales. |
| `datosNormalizados` | `Json?` | Datos después de la normalización. |
| `resolucion`, `resueltoPor`, `resueltoEn` | Campos de auditoría de la resolución manual. |

### 3.5 `Sincronizacion`

Una ejecución del worker.

| Campo | Tipo | Propósito |
|---|---|---|
| `archivoRuta`, `archivoHash`, `archivoTamano`, `archivoMtime` | — | Identifican el archivo leído. |
| `estado` | `EstadoSincronizacion` | `EN_CURSO`, `COMPLETADA`, `FALLIDA` o `ABORTADA`. |
| `inicio`, `fin` | `DateTime` | Ventana de ejecución. |
| `filasLeidas`, `filasInsertadas`, `filasActualizadas`, `filasVersionadas` | `Int` | Métricas del ciclo. |
| `duplicadosDetectados`, `revisionesCreadas` | `Int` | Métricas de calidad. |
| `mensaje` | `String?` | Resultado o causa de fallo. |

### 3.6 `ErrorSincronizacion`

Errores técnicos por hoja/fila.

### 3.7 `Auditoria`

Registro de toda acción automática relevante: normalizar, recuperar layout, deduplicar, crear revisión, resolver revisión.

---

## 4. Enums

| Enum | Valores |
|---|---|
| `HojaOrigen` | `ADM_ACTIVOS`, `ADM_RETIRADOS`, `PASANTES_PRACTICANTES`, `F_VENTA_NOMINA`, `F_VENTA_RETIRADOS`, `OTROS_TERCEROS`, `IDENTIFICACION` |
| `EstadoDeclaracion` | `VALIDA`, `PENDIENTE_REVISION` |
| `EstadoRevision` | `PENDIENTE`, `RESUELTO`, `DESCARTADO` |
| `EstadoSincronizacion` | `EN_CURSO`, `COMPLETADA`, `FALLIDA`, `ABORTADA` |
| `TipoRevision` | `CEDULA_ANOMALA`, `NOMBRE_MULTIPLE_CEDULA`, `MISMO_NOMBRE_VARIAS_CEDULAS`, `DUPLICADO`, `DESPLAZAMIENTO_NO_RECUPERABLE`, `CRUCE_ENTRE_HOJAS`, `ACTIVO_Y_RETIRADO`, `FECHA_AMBIGUA`, `FECHA_INVALIDA`, `ANIO_INCONSISTENTE`, `FORMULA_EXTERNA`, `CAMPOS_INCOMPLETOS`, `DECLARACION_SIN_DECLARADO`, `DECLARADO_SIN_CONFLICTO`, `CARGO_SIN_CLASIFICAR`, `OTRO` |

---

## 5. Índices y restricciones

### 5.1 Restricciones principales

- `Persona`: no hay índice único sobre cédula porque existen cédulas inválidas; se usa índice normal y lógica de normalización en el worker.
- `Declaracion.codigo`: `@unique`, pero nullable para las otras hojas. PostgreSQL permite múltiples `NULL`.
- `Declaracion`: `@@unique([hojaOrigen, claveNatural, ocurrencia])` garantiza idempotencia.
- `VersionDeclaracion`: `@@unique([declaracionId, numeroVersion])`.
- Todas las relaciones: `onDelete: Restrict`, `onUpdate: Cascade`.

### 5.2 Índices

| Modelo | Índices |
|---|---|
| `Persona` | `cedulaNormalizada`, `nombreCanonical`, `vistoEnUltimaSync` |
| `Declaracion` | `(personaId, fechaDeclaracion)`, `(hojaOrigen, filaOrigen)`, `(claveNatural, ocurrencia)`, `hashContenido`, `estadoDeclaracion`, `vistoEnUltimaSync` |
| `VersionDeclaracion` | `hashContenido`, `sincronizacionId` |
| `Revision` | `(estado, tipoRevision)`, `personaId`, `declaracionId`, `sincronizacionId` |
| `Sincronizacion` | `inicio`, `estado` |
| `ErrorSincronizacion` | `sincronizacionId`, `codigoError` |
| `Auditoria` | `(entidad, entidadId)`, `sincronizacionId`, `personaId`, `declaracionId` |

---

## 6. Mapeo de hallazgos del Excel al modelo

| Hallazgo (Fase 0) | Entidad / campo |
|---|---|
| 4.488 cédulas en bruto, 4.486 normalizadas | `Persona.cedulaNormalizada`, `Persona.cedulaCruda`, `Persona.nombres` |
| 8.446 filas en 7 hojas | `Declaracion` |
| `COD` único en `1. Identificación` | `Declaracion.codigo`, `claveNatural = COD:<codigo>` |
| 193 filas desplazadas | `Declaracion.varianteLayout`, `datosCrudos`, `Revision` si no se puede recuperar |
| 13 grupos duplicados | `Declaracion.hashContenido`, `ocurrencia`, `Auditoria` |
| 41 cruces `(cédula, fecha)` entre hojas | `Revision.tipoRevision = CRUCE_ENTRE_HOJAS` |
| 30 personas en activos y retirados | `Revision.tipoRevision = ACTIVO_Y_RETIRADO` |
| 26 nombres con varias cédulas | `Revision.tipoRevision = MISMO_NOMBRE_VARIAS_CEDULAS` |
| 110 filas incompletas | `Declaracion.estadoDeclaracion = PENDIENTE_REVISION` |
| Fechas ambiguas/inválidas | `Revision` con `FECHA_AMBIGUA` o `FECHA_INVALIDA`; `fechaDeclaracion = null` |
| Años inconsistentes | `Declaracion.anioDeclarado` + `Revision` |
| Fórmulas externas y `#REF!` | `Revision.tipoRevision = FORMULA_EXTERNA` |
| Desaparición de filas | `vistoEnUltimaSync = false` |
| Cambios en una fila | `VersionDeclaracion` |

---

## 7. Verificación de la fase

Comandos ejecutados:

```bash
npx prisma@6 format --schema prisma/schema.prisma
DATABASE_URL='postgresql://user:pass@localhost:5432/conflictos?schema=public' \
  npx prisma@6 validate --schema prisma/schema.prisma
```

Resultado:

```text
Prisma schema loaded from Proyectos/conflictos-interes/prisma/schema.prisma
The schema at Proyectos/conflictos-interes/prisma/schema.prisma is valid 🚀
```

Checklist:

- [x] El esquema es válido para PostgreSQL.
- [x] No existe entidad `HistorialLaboral`.
- [x] No existe campo `nivelRiesgo` ni modelo de valoración de riesgo.
- [x] Una fila del Excel se mapea a una `Declaracion`.
- [x] Existen `VersionDeclaracion`, `Revision`, `Sincronizacion`, `ErrorSincronizacion` y `Auditoria`.
- [x] No hay `onDelete: Cascade` en datos de negocio.
- [x] La idempotencia está garantizada por claves naturales y hash.
- [x] Se conservan datos crudos y normalizados.
- [x] No se ha conectado a PostgreSQL ni generado migraciones.

**Resultado:** Fase 2 completa.

---

## 8. Próxima fase

**Fase 3 — Backend NestJS**

Incluirá:

- Creación real del monorepo y `package.json`.
- Configuración de NestJS, Prisma y variables de entorno.
- Generación del cliente Prisma y de la migración inicial.
- Módulos `Health`, `Personas`, `Declaraciones`, `Revisiones` y `Sincronizacion`.
- DTOs compartidos desde `packages/shared`.
- Endpoints REST base.
- Implementación del `sync-worker` con ExcelJS, lock, normalización y auditoría.

> Nota: el esquema ya está validado, pero todavía no se ha creado `package.json`, instalado dependencias ni generado la migración contra una base de datos real.
