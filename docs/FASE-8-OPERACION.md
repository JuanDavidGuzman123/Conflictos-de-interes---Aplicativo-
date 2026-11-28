# Fase 8 — Operación

## Respaldo y restauración

El clúster PostgreSQL embebido no incluye `pg_dump`, por lo que el respaldo es lógico: se exportan todas las tablas a JSON con Prisma.

Crear respaldo:

```bash
npm run db:backup
```

Crear respaldo en una ruta concreta:

```bash
npm run db:backup -- backups/2026-11-28.json
```

Restaurar sobre la base actual sin borrar registros existentes:

```bash
npm run db:restore -- backups/2026-11-28.json
```

Restaurar reemplazando el contenido actual:

```bash
npm run db:restore -- backups/2026-11-28.json --clean
```

La restauración respeta el orden de dependencias: usuarios, sesiones, auditorías de autenticación, sincronizaciones, personas, declaraciones, versiones, revisiones, errores y auditoría general. `archivoTamano` se convierte de nuevo a `BigInt`.

Prueba recomendada antes de usar un respaldo en producción:

```bash
npm run db:backup -- backups/verificacion.json
npm run db:restore -- backups/verificacion.json --clean
npm run typecheck
```

## CI

`.github/workflows/ci.yml` ejecuta, en `push` a `main` y en cada `pull request`:

```bash
npm ci
npm run prisma:validate
npm run typecheck
npm run build
```

El flujo no necesita PostgreSQL porque no ejecuta migraciones ni pruebas end-to-end.

## Pruebas end-to-end

Playwright cubre ingreso, navegación a Personas, Bandeja de revisión y Calidad de datos.

```bash
npm run db:run
ADMIN_PASSWORD='contraseña-admin' npm run test:e2e
```

Si los servidores ya están activos, se pueden reutilizar:

```bash
E2E_BASE_URL=http://127.0.0.1:5173 ADMIN_PASSWORD='contraseña-admin' npm run test:e2e
```

Si Playwright aún no tiene navegadores instalados:

```bash
npx playwright install chromium
```

## HTTPS

`deploy/nginx.conf` termina TLS en el puerto 443 y hace proxy de `/api/` hacia el backend `:3000` y del resto hacia el frontend `:5173`.

Antes de exponer el servicio:

1. Reemplazar `conflictos.example.local` por el dominio real.
2. Obtener certificados con Certbot.
3. Configurar el entorno del backend:

```env
HTTPS_ONLY=true
COOKIE_SECURE=true
HSTS_ENABLED=true
PUBLIC_ORIGIN=https://conflictos.example.local
```

4. Recargar Nginx y verificar que `/api/health` responda `ok` bajo HTTPS.

El Excel fuente sigue siendo solo lectura; la base PostgreSQL es la única copia consultada por el aplicativo.
