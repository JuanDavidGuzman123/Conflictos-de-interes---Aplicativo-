# Fase 5 — Frontend administrativo

## Estado

Implementado como SPA React + TypeScript + Vite + Tailwind + Lucide, servida en `http://localhost:5173`.
 El frontend consume exclusivamente la API REST; no accede a PostgreSQL ni al Excel. Validado contra PostgreSQL 19 local y datos reales cargados por el sincronizador.

## Archivos principales

- `apps/frontend/src/App.tsx`: verificación de sesión, shell responsive, navegación lateral sticky, encabezado y estado de conexión con `/api/health`.
- `apps/frontend/src/api.ts`: único cliente HTTP con `fetch`, serialización de query params y manejo de errores.
- `apps/frontend/src/views/Inicio.tsx`: vista de bienvenida sin métricas, con accesos rápidos y notas operativas.
- `apps/frontend/src/views/Personas.tsx`: listado con búsqueda diferida por cédula exacta, código, nombre y coincidencias parciales, con paginación progresiva.
- `apps/frontend/src/views/FichaPersona.tsx`: cabecera consolidada, categorías de origen, declaraciones y revisiones pendientes.
- `apps/frontend/src/views/Historial.tsx`: resumen y línea de tiempo derivada de declaraciones persistentes.
- `apps/frontend/src/views/Declaraciones.tsx`: listado global con filtros por hoja/estado y paginación progresiva.
- `apps/frontend/src/views/Revisiones.tsx`: bandeja con filtros, detalle de datos crudos/normalizados, resolución manual y paginación.
- `apps/frontend/src/views/Sincronizacion.tsx`: historial de ejecuciones, errores y recarga manual.
- `apps/frontend/src/views/Login.tsx`: inicio de sesión del único rol `ADMINISTRADOR`.
- `apps/frontend/src/components/ui.tsx`: paneles, badges, tablas, skeletons, estados de error, paginación y visualización de JSON.
- `apps/frontend/src/components/VersionesDeclaracion.tsx`: modal con el historial inmutable de una declaración.
- `packages/shared/src/index.ts`: DTOs tipados para persona, declaración, versión, revisión, sincronización e historial.

## Vistas implementadas

| Vista | Datos | Funcionalidad |
|---|---|---|
| Inicio | Ninguno | Bienvenida, accesos rápidos a las secciones y reglas operativas. |
| Personas | `GET /api/personas?q=&skip=&take=` | Búsqueda con debounce de 300 ms, categorías, enlace a ficha y paginación progresiva. |
| Ficha de persona | `GET /api/personas/:id`, `GET /api/declaraciones/:id/versiones` | Cabecera consolidada, declaraciones, versiones, revisiones pendientes y acceso al historial. |
| Historial | `GET /api/declaraciones/persona/:id/historial` | Resumen y línea de tiempo; marca cada registro como derivado. |
| Declaraciones | `GET /api/declaraciones?hojaOrigen=&estado=&skip=&take=` | Filtros, paginación, acceso a la ficha de la persona y a las versiones. |
| Bandeja de revisión | `GET /api/revisiones`, `PATCH /api/revisiones/:id` | Filtros por estado/tipo, inspección de datos crudos, resolución manual y paginación. |
| Sincronización | `GET /api/sincronizaciones` | Ejecuciones, hash del archivo, errores y recarga manual. |

## Reglas preservadas

- El frontend no edita el Excel, no escribe en PostgreSQL y no corrige cédulas ni fechas ambiguas.
- La ficha consolida apariciones; el historial se deriva de declaraciones, sin inventar fechas de ingreso/retiro.
- Las revisiones conservan `datosCrudos` y `datosNormalizados` para auditoría.
- La resolución de una revisión usa `PATCH /api/revisiones/:id`, coherente con el controlador real del backend.

## Mejoras de interfaz

- Paleta verde/amarilla suave sobre neutros cálidos; rojo reservado para errores y estados fallidos.
- Shell responsive con barra lateral sticky, encabezado fijo, estado de conexión visible y navegación accesible.
- Componentes base homogéneos: paneles, badges, campos, botones, skeletons de carga y estados de error.
- Paginación progresiva en Personas, Declaraciones y Revisiones; antes solo se mostraban los primeros 100 registros.
- Filas seleccionables con teclado (`Enter`/`Espacio`) y foco visible.
- Ficha de persona con cabecera visual, iniciales y categorías; historial con resumen y línea de tiempo.
- Modal de versiones con datos inmutables por declaración, motivo, hash y fecha.
- Sincronización con recarga manual y detalle de ejecución más legible.

## Verificación

- `npm run typecheck && npm run build` a nivel raíz: correcto. Bundle único de 282.00 kB (83.95 kB gzip), sin advertencias de tamaño.
- `GET http://127.0.0.1:3000/health`: `{"status":"ok"}`.
- `GET http://127.0.0.1:5173/api/declaraciones/:id/versiones`: responde el historial de versiones a través del proxy de Vite.
- `GET /personas?q=1070593416`: devuelve `coincidencia: CEDULA`; por código `C15` devuelve `CODIGO` y por nombre devuelve `NOMBRE`.
- `PATCH /api/revisiones/:id`: estado inválido devuelve `400`; `RESUELTO` guarda `resolucion`, `resueltoPor` y `resueltoEn`; volver a `PENDIENTE` limpia esos tres campos. La revisión de prueba se restauró a su estado original.
- Migraciones aplicadas: `20261126000000_init`, `20261126010000_declaracion_codigo_no_unico` y `20261126020000_revision_clave_unica`.

## Arranque local

```bash
npm run db:run
npm run dev:backend
npm run dev:frontend
```

`db:run` mantiene PostgreSQL en `127.0.0.1:55432`; `db:init` crea el clúster si no existe, `db:status` consulta su estado y `db:stop` lo detiene. La URL de conexión está en `.env`.
