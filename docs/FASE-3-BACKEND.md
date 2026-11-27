# Fase 3 — Backend NestJS (scaffold funcional)

## Estado

Completada a nivel de estructura, tipos, compilación y contratos HTTP. No se ha ejecutado contra PostgreSQL porque en el entorno actual no hay servidor ni cliente `psql`, `pg_isready`, Docker ni Podman disponibles.

## Estructura

- `apps/backend/src/main.ts`: arranque NestJS, prefijo global `/api`.
- `apps/backend/src/app.module.ts`: módulos `Health`, `Personas`, `Declaraciones`, `Revisiones` y `Sincronizacion`.
- `apps/backend/src/prisma/`: `PrismaModule` y `PrismaService`.
- `packages/shared/src/index.ts`: tipos comunes, constantes de hojas y normalizadores.

## Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/health` | Estado del servicio. |
| GET | `/api/personas?skip=&take=&q=` | Listado de personas con búsqueda por cédula exacta, código, nombre y coincidencias parciales. |
| GET | `/api/personas/cedula/:cedula` | Ficha por cédula normalizada. |
| GET | `/api/personas/:id/categorias` | Categorías de origen de una persona. |
| GET | `/api/personas/:id` | Detalle de persona. |
| GET | `/api/declaraciones?skip=&take=&personaId=&hojaOrigen=&estado=` | Listado filtrable de declaraciones. |
| GET | `/api/declaraciones/persona/:personaId/historial` | Historial derivado de declaraciones. |
| GET | `/api/declaraciones/:id/versiones` | Versiones inmutables de una declaración. |
| GET | `/api/declaraciones/:id` | Detalle de declaración. |
| GET | `/api/revisiones?skip=&take=&estado=&tipo=` | Cola de revisión. |
| GET | `/api/revisiones/:id` | Detalle de revisión. |
| PATCH | `/api/revisiones/:id` | Resolución manual de revisión. |
| GET | `/api/sincronizaciones?take=` | Historial de sincronizaciones. |
| GET | `/api/sincronizaciones/ultima` | Última sincronización registrada. |
| GET | `/api/sincronizaciones/:id` | Detalle de sincronización. |

Las rutas estáticas se declaran antes que `:id` para evitar capturas erróneas.

`PATCH /api/revisiones/:id` valida el estado en runtime con `ESTADOS_REVISION`. Al volver a `PENDIENTE` se limpian `resolucion`, `resueltoPor` y `resueltoEn`; al resolver o descartar se registran los tres campos. Los filtros `estado` y `tipo` también se validan antes de consultar Prisma.

## Decisiones aplicadas

- Una fila del Excel se modela como una `Declaracion`; una `Persona` puede tener muchas declaraciones.
- El historial laboral es derivado: no se inventan `fechaIngreso` ni `fechaRetiro`.
- No existe campo `nivelRiesgo`; la hoja `Valoración al riesgo` se ignora para esta fase.
- Las declaraciones incompletas de `1. Identificación` se marcan `PENDIENTE_REVISION`.
- No se eliminan personas ni declaraciones cuando desaparecen del Excel.

## Verificación

Comandos ejecutados con éxito:

```bash
npm run typecheck
npm run build
npm run prisma:generate
```

Salida relevante de `npm run typecheck`: sin errores en `shared`, `backend`, `sync-worker` ni `frontend`.

Salida relevante de `npm run build`: `nest build`, `tsc` y `vite build` completados. Vite advierte que el bundle supera 500 kB; no es un error de compilación.

## Pendiente para ejecución real

- Definir `DATABASE_URL` apuntando a PostgreSQL.
- Aplicar la migración `20261126000000_init`.
- Levantar `npm run dev:backend` y verificar `/api/health`.
