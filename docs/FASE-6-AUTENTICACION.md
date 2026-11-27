# Fase 6 — Autenticación administrativa

## Estado

Implementado. El aplicativo exige inicio de sesión para todas las rutas de datos. Solo existe el rol `ADMINISTRADOR`, almacenado en PostgreSQL. La sesión se mantiene con una cookie `httpOnly` y se cierra con `POST /auth/logout`.

## Decisiones

- La credencial administrativa vive en la tabla `Usuario`; no hay autoregistro ni selección de roles.
- El único rol posible es `ADMINISTRADOR`, modelado como enum de Prisma.
- Las contraseñas se guardan con `scrypt` + salt aleatorio; nunca se almacenan en texto plano.
- El token de sesión es opaco, de 32 bytes aleatorios; solo se guarda su SHA-256 en `Sesion`.
- La cookie `sid` usa `httpOnly`, `sameSite=lax`, `path=/` y `secure` cuando `NODE_ENV=production`.
- La duración por defecto es 12 horas y se configura con `SESSION_TTL_HOURS`.
- `/health`, `/auth/login` y `/auth/logout` son públicos; el resto de rutas pasa por `AuthGuard`.

## Archivos principales

- `prisma/schema.prisma`: modelos `Usuario` y `Sesion`, enum `RolUsuario`.
- `prisma/migrations/20261127000000_auth_usuarios_sesiones/migration.sql`: migración aplicada.
- `scripts/seed-admin.mjs`: siembra o actualiza el administrador desde `.env`.
- `apps/backend/src/auth/`: guard global, servicio de sesiones, controlador y decorador `@Public()`.
- `apps/backend/src/health/health.controller.ts`: marcado como público.
- `apps/backend/src/main.ts`: CORS con `credentials: true`.
- `packages/shared/src/index.ts`: DTOs `LoginRequest`, `UsuarioAutenticado` y `RolUsuario`.
- `apps/frontend/src/views/Login.tsx`: pantalla de inicio de sesión.
- `apps/frontend/src/App.tsx`: verificación de sesión, pantalla de carga y cierre de sesión.
- `apps/frontend/src/api.ts`: envía cookies en todas las peticiones y expone `api.auth`.

## Endpoints

| Método | Ruta | Acceso | Respuesta |
|---|---|---|---|
| `POST` | `/auth/login` | Público | Usuario autenticado y cookie `sid`. |
| `POST` | `/auth/logout` | Público | Revoca la sesión y limpia la cookie. |
| `GET` | `/auth/me` | Autenticado | Usuario de la sesión actual. |
| `GET` | `/health` | Público | Estado del servicio. |

## Configuración inicial

Agregar a `.env`:

```bash
ADMIN_EMAIL=admin@conflictos.local
ADMIN_PASSWORD=<contraseña-inicial>
ADMIN_NOMBRE=Administrador
SESSION_TTL_HOURS=12
```

Luego ejecutar:

```bash
npx prisma migrate deploy --schema prisma/schema.prisma
npm run prisma:generate
npm run db:seed:admin
```

El seed es idempotente: si el correo ya existe, actualiza nombre, contraseña, rol y estado activo.

## Verificación

- `npm run typecheck && npm run build`: correcto, sin advertencias de tamaño.
- `GET /health` sin sesión: `200`.
- `GET /personas` sin sesión: `401`.
- `POST /auth/login` con credenciales válidas: `200`, cookie `HttpOnly; SameSite=Lax; Path=/; Max-Age=43200`.
- `GET /auth/me` con cookie: `200`; sin cookie: `401`.
- `GET /personas` con cookie: `200`.
- `POST /auth/logout`: `200`; `GET /auth/me` posterior: `401`.
- Credenciales inválidas: `401`; cuerpo incompleto: `400`.
- Flujo validado también a través del proxy de Vite en `http://localhost:5173/api`.

## Pendiente

- Cambiar la contraseña inicial antes de exponer el aplicativo fuera del entorno local.
- Si se requieren varios usuarios, ampliar el modelo conservando el enum de un solo rol por ahora.
