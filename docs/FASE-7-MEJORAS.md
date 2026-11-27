# Fase 7 — Mejoras de consulta, rendimiento, seguridad y operación

## Alcance

- Versiones de declaración consultables desde la ficha de persona y desde el listado global.
- Búsqueda priorizada por cédula exacta, código de declaración, nombre y coincidencia parcial.
- Módulo de métricas retirado de backend, frontend, types y dependencias.
- Login con límite de intentos, auditoría en PostgreSQL, cookies seguras configurables, cabeceras de seguridad y redirección HTTPS opcional.
- Sync worker preparado como servicio systemd con alertas por webhook.

## Versiones de declaración

- Endpoint nuevo: `GET /declaraciones/:id/versiones`, protegido por sesión.
- La ruta se declara antes de `GET /declaraciones/:id` para evitar captura por parámetro.
- Respuesta ordenada por `numeroVersion` descendente.
- UI: modal `VersionesDeclaracion` con versión actual/histórica, motivo, hash SHA-256, fecha y datos de cada versión.
- Accesos: botón `Historial` en la tabla de declaraciones de la ficha y en el listado global.

## Búsqueda

- `GET /personas?q=...` prioriza:
  1. Cédula normalizada exacta.
  2. Código o número de carpeta exacto en declaraciones.
  3. Nombre canónico o variantes exactas.
  4. Nombre parcial en personas y declaraciones.
  5. Código parcial y cédula aproximada como último recurso.
- Cada resultado incluye `coincidencia`: `CEDULA`, `CODIGO`, `NOMBRE` o `FUZZY`.
- La UI muestra la etiqueta de coincidencia y el placeholder `Cédula, nombre o código`.

## Retiro de métricas

- Eliminados `apps/backend/src/metricas/`, `GET /metricas`, el tipo `Metricas` y el acceso `api.metricas`.
- Eliminadas las vistas `Dashboard.tsx` y `DashboardCharts.tsx`, su entrada de navegación y la dependencia `recharts`.
- La vista inicial del frontend es `Inicio`, sin métricas: bienvenida, accesos rápidos y notas operativas.
- La navegación conserva Inicio, Personas, Declaraciones, Bandeja de revisión y Sincronización.

## Seguridad

- Nueva tabla `EventoAutenticacion` con tipos `LOGIN_EXITOSO`, `LOGIN_FALLIDO` y `LOGOUT`.
- Límite de intentos fallidos por correo dentro de una ventana configurable.
- Respuesta `429` al superar el límite.
- Cookies `httpOnly`, `sameSite=lax`, `path=/`, con `secure` activo en producción o cuando `COOKIE_SECURE=true`.
- Cabeceras `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy` y `Permissions-Policy`.
- `HSTS` y redirección `308` a HTTPS son opcionales.
- Variables nuevas en `.env`:

```dotenv
MAX_LOGIN_INTENTOS=5
LOGIN_BLOQUEO_MINUTOS=15
HTTPS_ONLY=false
COOKIE_SECURE=false
HSTS_ENABLED=false
ALERT_WEBHOOK_URL=
PUBLIC_ORIGIN=
```

## Sync worker como servicio

- Script raíz: `npm run start:sync`.
- Script del worker: `node dist/main.js`.
- Unidad systemd: `deploy/conflictos-sync.service`.
- Instalación:

```bash
sudo cp deploy/conflictos-sync.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now conflictos-sync
journalctl -u conflictos-sync -f
```

- Si `ALERT_WEBHOOK_URL` está definida, cada sincronización fallida envía:

```json
{
  "titulo": "Sincronización fallida",
  "detalle": "mensaje del error",
  "origen": "conflictos-sync-worker",
  "fecha": "ISO-8601"
}
```

## Validación

- `npm run typecheck`: correcto.
- `npm run build`: correcto, sin módulo de métricas ni dependencia de Recharts.
- Migraciones aplicadas mediante `npx prisma migrate deploy`.
- `GET /health`: `200` con cabeceras de seguridad.
- `GET /metricas`: `404`; `GET /personas` sin sesión: `401`.
- Login administrativo: `200`, evento `LOGIN_EXITOSO` registrado.
- Intentos fallidos de prueba: `401` cinco veces y `429` la sexta; eventos de prueba eliminados.
- `GET /declaraciones/:id/versiones`: versión inicial devuelta correctamente.
- Búsquedas validadas: cédula `1070593416` → `CEDULA`, nombre `MENDEZ ROJAS ENID LIZETH` → `NOMBRE`, código `C15` → `CODIGO`.
- `HTTPS_ONLY=true` en puerto temporal: `308` a `https://conflictos.local/health`.
- Webhook de alertas validado con sincronización fallida controlada; registros de prueba eliminados.
