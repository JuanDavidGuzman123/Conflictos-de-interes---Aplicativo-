# Conexión con SharePoint

La integración soporta dos fuentes de solo lectura:

1. **Microsoft Graph** (permisos de aplicación en Entra ID): requiere consentimiento de un administrador del tenant.
2. **App-Only del sitio (REST)**: una app registrada dentro del propio sitio de SharePoint. La crea un **administrador del sitio** (no del tenant) y no necesita consentimiento de Entra ID. Es la alternativa cuando el admin del tenant no está disponible.

## Opción recomendada: compartir el registro de app con Aplicativo-Cumplimiento

Este proyecto y el aplicativo "Aplicativo-Cumplimiento" leen libros del mismo sitio de SharePoint (`ganagana2.sharepoint.com/sites/GESTIONCOMPLIANCE`). Se recomienda usar **un solo registro de app en Microsoft Entra** para ambos:

- La app compartida necesita los permisos de aplicación `Files.Read.All` y `Sites.Read.All` (este aplicativo usa ambos; Aplicativo-Cumplimiento usa `Files.Read.All` y, opcionalmente, el permiso delegado `Files.Read.All` para su device login).
- En **Authentication** de la app agregue como redirect URI web el callback de este aplicativo: `http://localhost:3000/api/sharepoint/callback` (desarrollo) y `https://<dominio>/api/sharepoint/callback` (producción).
- Con las mismas `SHAREPOINT_TENANT_ID`, `SHAREPOINT_CLIENT_ID` y `SHAREPOINT_CLIENT_SECRET` en ambos proyectos, **un solo consentimiento de administrador cubre los dos aplicativos y los cuatro libros**.

## 1. Registrar la aplicación en Microsoft Entra (solo si no se comparte)

1. Entra ID → **App registrations** → **New registration**.
2. Nombre: `Conflictos de interés FR-SG-93`.
3. Supported account types: **Accounts in this organizational directory only**.
4. Redirect URI (Web): `http://localhost:3000/api/sharepoint/callback`.
5. En producción agrega también `https://<dominio>/api/sharepoint/callback`.

Copia el **Tenant ID** y el **Application (client) ID**.

## 2. Permisos

En **API permissions** → **Add a permission** → **Microsoft Graph** → **Application permissions**, agrega:

- `Sites.Read.All`
- `Files.Read.All`

No es necesario marcar “Grant admin consent” allí: el enlace que genera el aplicativo hace esa autorización con la cuenta administradora.

## 3. Secreto del cliente

En **Certificates & secrets** → **New client secret**, crea un secreto y copia su valor inmediatamente.

## 4. Variables de entorno

Completa `.env` con:

```env
SHAREPOINT_ENABLED=true
SHAREPOINT_TENANT_ID=<tenant-id>
SHAREPOINT_CLIENT_ID=<client-id>
SHAREPOINT_CLIENT_SECRET=<client-secret>
SHAREPOINT_REDIRECT_URI=http://localhost:3000/api/sharepoint/callback
SHAREPOINT_FRONTEND_URL=http://localhost:5173
SHAREPOINT_SITE_ID=<site-id>
SHAREPOINT_DRIVE_ID=<drive-id>
SHAREPOINT_FILE_PATH=/Documentos/0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx
SHAREPOINT_ITEM_ID=
```

Alternativamente, si conoces el ID del elemento, puedes usar `SHAREPOINT_ITEM_ID` y dejar `SHAREPOINT_FILE_PATH` vacío. En ese caso `SHAREPOINT_DRIVE_ID` es obligatorio; `SHAREPOINT_SITE_ID` es opcional.

La ruta es relativa a la raíz de la unidad de SharePoint. El archivo se lee en modo solo lectura; nunca se escribe ni se modifica.

Sitio ya identificado desde la URL proporcionada:

- Sitio: `https://ganagana2.sharepoint.com/sites/GESTIONCOMPLIANCE`
- `SHAREPOINT_SITE_ID=ganagana2.sharepoint.com:/sites/GESTIONCOMPLIANCE`
- Biblioteca/carpeta: `Documentos compartidos/BASES DE DATOS`
- `SHAREPOINT_DRIVE_ID` se deja vacío para usar la unidad principal del sitio.
- `SHAREPOINT_FILE_PATH=/Documentos compartidos/BASES DE DATOS/0. Matriz de identificación y seguimiento de Conflictos de interes FR-SG-93.xlsx`

Si el archivo remoto tiene otro nombre, cambia solo `SHAREPOINT_FILE_PATH`.

## 5. Obtener Site ID y Drive ID

Después de configurar las credenciales, la forma más sencilla es usar Graph Explorer con una cuenta con acceso al sitio:

- Sitio: `GET https://graph.microsoft.com/v1.0/sites/<hostname>:/sites/<nombre-del-sitio>`
- Unidad: `GET https://graph.microsoft.com/v1.0/sites/<site-id>/drives`

También se puede obtener el `item-id` consultando el archivo dentro de la unidad.

## 6. Aceptar los permisos

1. Reinicia el backend para que lea las nuevas variables.
2. Ingresa al aplicativo y abre **SharePoint** en la navegación.
3. Pulsa **Otorgar permisos**.
4. Inicia sesión con la cuenta administradora de Microsoft.
5. Acepta el consentimiento de `Sites.Read.All` y `Files.Read.All`.

Microsoft redirige al aplicativo con `?sharepoint=autorizado`. La vista consulta de nuevo el estado y debe mostrar `ACTIVO`, el nombre del archivo, su tamaño y la fecha de modificación.

Si la app se comparte con Aplicativo-Cumplimiento, también basta con que el administrador abra una vez la URL de consentimiento de administrador (generada por cualquiera de los dos aplicativos o con `https://login.microsoftonline.com/{TENANT_ID}/adminconsent?client_id={CLIENT_ID}`): el consentimiento queda registrado en el tenant y ambos aplicativos lo aprovechan.

## 7. Sincronización

Con `SHAREPOINT_ENABLED=true` y la configuración completa, el worker descarga el Excel desde Graph antes de procesarlo, compara la versión remota dos veces para evitar archivos en edición y registra la sincronización con `archivoRuta` tipo `sharepoint://…`.

Si la integración está desactivada o incompleta, el worker sigue usando `EXCEL_PATH` o la ruta local por defecto. No es necesario cambiar ningún otro módulo.

## 8. Alternativa sin admin del tenant: consentimiento delegado del usuario

> Nota: la vía App-Only clásica del sitio (`appregnew.aspx`/`appinv.aspx`) **ya no está disponible en este tenant** ("El servicio que está buscando ya no está disponible"). Microsoft está retirando ese modelo. El código de soporte (`sharepoint-rest`) queda listo por si otro tenant lo permite, pero aquí se usa la vía delegada.

Con el consentimiento **delegado**, un usuario (no el admin del tenant) autoriza el permiso `Files.Read.All` con su propia cuenta. Si el tenant exige aprobación, se envía una solicitud a los administradores designados (le llega por correo).

1. Ejecuta en la raíz del repositorio:

```bash
npm run auth:sharepoint
```

2. Abre `https://login.microsoft.com/device`, ingresa el código que imprime el comando e inicia sesión con la cuenta que tiene acceso al sitio de SharePoint.
3. Acepta el permiso `Files.Read.All` (o envía la solicitud de aprobación si el tenant lo exige).
4. Al completar, el comando guarda el refresh token en `~/.local/share/conflictos-interes/sharepoint-tokens.json` (configurable con `SHAREPOINT_TOKEN_FILE`).

El backend y el sync worker usan automáticamente el token delegado (renovándolo) antes de intentar el flujo de aplicación. `GET /api/sharepoint/estado` debe mostrar `ACTIVO` y el archivo de la matriz.

## Endpoints

- `GET /api/sharepoint/estado`
- `GET /api/sharepoint/consentir`
- `GET /api/sharepoint/callback` (público; usado por Microsoft)

El `client_secret` nunca se devuelve al frontend; solo se reporta si está configurado.
