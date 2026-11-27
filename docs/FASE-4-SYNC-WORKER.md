# Fase 4 — Sincronizador de Excel

## Estado

Implementado y validado end-to-end con PostgreSQL 19 local. El entorno no permitía `pacman` sin contraseña, así que PostgreSQL se instaló en espacio de usuario mediante `embedded-postgres`, sin Docker.

## Archivos principales

- `apps/sync-worker/src/excel.reader.ts`: lectura con ExcelJS, detección de variantes, normalización y detección de anomalías.
- `apps/sync-worker/src/sync.service.ts`: bloqueo, estabilidad del archivo, upserts, versionado, auditoría, revisiones y registro de sincronización.
- `apps/sync-worker/src/main.ts`: ejecución inicial y ciclo periódico (`SYNC_INTERVAL_MS`, por defecto 60000).
- `packages/shared/src/index.ts`: normalizadores y tipos compartidos.

## Flujo implementado

1. Lee `EXCEL_PATH` o usa la ruta por defecto del diagnóstico.
2. Verifica tamaño mínimo, ausencia de archivos temporales `~$`, `.tmp`, `.part`, `.lock`, estabilidad de tamaño, `mtime` y SHA-256 entre dos lecturas separadas 250 ms.
3. Lee las 7 hojas de personas con ExcelJS sin escribir el archivo.
4. Detecta variante de layout por fila:
   - `NORMAL`
   - `SHIFT_PLUS_1` (`ADM Retirados`)
   - `SHIFT_PLUS_1_ESTADO` y `SHIFT_PLUS_2` (`F.V Retirados`)
5. Normaliza cédulas sin corregir dígitos, texto, fechas, año y marcadores `SI/NO`.
6. Calcula `claveNatural` y `hashContenido`; asigna `ocurrencia` para duplicados exactos.
7. Adquiere `pg_try_advisory_xact_lock` dentro de una transacción; si no lo obtiene, omite el ciclo.
8. Upsert de `Persona` y `Declaracion`, creando `VersionDeclaracion` cuando cambia el hash.
9. Marca `vistoEnUltimaSync = false` en registros no vistos, sin borrarlos.
10. Crea `Revision`, `Auditoria`, `Sincronizacion` y `ErrorSincronizacion` según corresponda.

## Reglas de seguridad aplicadas

- El Excel es solo lectura; nunca se modifica ni se elimina.
- No se ejecutan dos sincronizaciones simultáneas: bloqueo en memoria y advisory lock transaccional.
- Si el archivo cambia durante la lectura, no se procesa.
- La desaparición de filas no se interpreta como retiro; solo cambia `vistoEnUltimaSync`.
- No se corrigen cédulas anómalas: se conservan y generan revisión.
- Las fechas ambiguas o inválidas se registran; no se inventan valores.

## Métricas observadas en el Excel real

Lectura realizada sobre `/home/juandg/Descargas/0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx`:

```text
hojas: 7
filas: 8446
revisiones: 637
```

Distribución por hoja:

| Hoja | Filas |
|---|---:|
| ADM Activos | 1031 |
| ADM Retirados | 708 |
| Relación Pasantes, Practicantes | 241 |
| F. de Venta nómina | 2365 |
| F.V Retirados | 2723 |
| Otros terceros | 1043 |
| 1. Identificación | 335 |

Variantes detectadas:

```text
ADM_ACTIVOS:NORMAL 1031
ADM_RETIRADOS:NORMAL 632
ADM_RETIRADOS:SHIFT_PLUS_1 75
PASANTES_PRACTICANTES:NORMAL 241
F_VENTA_NOMINA:NORMAL 2365
F_VENTA_RETIRADOS:NORMAL 2605
F_VENTA_RETIRADOS:SHIFT_PLUS_1_ESTADO 2
F_VENTA_RETIRADOS:SHIFT_PLUS_2 116
OTROS_TERCEROS:NORMAL 1043
IDENTIFICACION:NORMAL 335
```

Revisiones detectadas:

| Tipo | Cantidad |
|---|---:|
| CAMPOS_INCOMPLETOS | 135 |
| CRUCE_ENTRE_HOJAS | 405 |
| CEDULA_ANOMALA | 17 |
| ANIO_INCONSISTENTE | 17 |
| DUPLICADO | 14 |
| FECHA_INVALIDA | 12 |
| DECLARADO_SIN_CONFLICTO | 10 |
| DECLARACION_SIN_DECLARADO | 4 |
| ACTIVO_Y_RETIRADO | 23 |

El diagnóstico registró 13 grupos duplicados tras normalizar; el lector detecta 14 pares exactos porque además identifica un par idéntico en `Otros terceros` (filas 360 y 600). Queda registrado en auditoría para revisión, no fusionado silenciosamente.

## Verificación

Comandos ejecutados con éxito:

```bash
npm run typecheck
npm run build
npm run db:init
npm run db:run
npx prisma migrate deploy --schema prisma/schema.prisma
npm run prisma:generate
npm run dev:sync
```

Resultado de la lectura del Excel real:

```json
{
  "hojas": 7,
  "filas": 8446,
  "revisiones": 678
}
```

Resultado de la sincronización inicial y de los ciclos posteriores sobre la misma base:

```text
inicial:    8446 insertadas, 0 actualizadas, 0 versionadas, 678 revisiones
posteriores: 0 insertadas, 0 actualizadas, 0 versionadas, 0 revisiones nuevas
```

Estado final verificado en PostgreSQL:

```text
personas: 4489
declaraciones: 8446
revisiones: 678
versiones: 8446
sincronizaciones: 5 COMPLETADA
```

Correcciones encontradas durante la validación real:

- `PrismaService` ahora se inyecta con `@Inject(PrismaService)` porque `tsx` no emite metadata de decoradores.
- `Declaracion.codigo` dejó de ser único; el Excel contiene códigos repetidos.
- `Revision.claveRevision` es única para hacer idempotente la creación de revisiones.
- La `ocurrencia` se asigna por `(hojaOrigen, claveNatural)` para que filas con igual clave natural pero contenido distinto no compitan por el mismo registro.
- `codigo` no identifica persona: es un marcador compartido por muchas filas. Las personas sin cédula se deduplican por `(hojaOrigen, nombreCanonical)` normalizado; se consolidaron las fichas `T.I` duplicadas sin perder declaraciones, revisiones ni auditoría.

## Pendiente

- Ajustar umbrales de lotes o índices si el Excel crece.
- Revisar los 678 casos detectados desde la bandeja del frontend.
