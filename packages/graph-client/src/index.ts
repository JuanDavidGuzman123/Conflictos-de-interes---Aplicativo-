export interface ConfigSharepoint {
  habilitado: boolean;
  tenantId: string | null;
  clientId: string | null;
  clientSecret: string | null;
  redirectUri: string | null;
  siteId: string | null;
  driveId: string | null;
  filePath: string | null;
  itemId: string | null;
}

export * from './sharepoint-rest';
export { leerRefreshToken, guardarRefreshToken, rutaTokenFile } from './delegated-token';

import { guardarRefreshToken, leerRefreshToken } from './delegated-token';

export interface MetadatosSharepoint {
  nombre: string;
  tamano: bigint;
  modificado: Date;
}

interface TokenCache {
  clave: string;
  token: string;
  expira: number;
}

const GRAFICO = 'https://graph.microsoft.com';
const LOGIN = 'https://login.microsoftonline.com';
const PERMISOS = ['Sites.Read.All', 'Files.Read.All'];

let cache: TokenCache | null = null;

function valor(variable: string): string | null {
  const texto = process.env[variable]?.trim();
  return texto ? texto : null;
}

export function leerConfigSharepoint(): ConfigSharepoint {
  return {
    habilitado: process.env.SHAREPOINT_ENABLED === 'true',
    tenantId: valor('SHAREPOINT_TENANT_ID'),
    clientId: valor('SHAREPOINT_CLIENT_ID'),
    clientSecret: valor('SHAREPOINT_CLIENT_SECRET'),
    redirectUri: valor('SHAREPOINT_REDIRECT_URI'),
    siteId: valor('SHAREPOINT_SITE_ID'),
    driveId: valor('SHAREPOINT_DRIVE_ID'),
    filePath: valor('SHAREPOINT_FILE_PATH'),
    itemId: valor('SHAREPOINT_ITEM_ID'),
  };
}

export function permisosSharepoint(): readonly string[] {
  return PERMISOS;
}

export function configuracionConsentimientoValida(config: ConfigSharepoint): boolean {
  return Boolean(config.tenantId && config.clientId && config.redirectUri);
}

export function configuracionLecturaValida(config: ConfigSharepoint): boolean {
  if (!config.habilitado || !config.tenantId || !config.clientId || !config.clientSecret) {
    return false;
  }
  if (config.itemId) return Boolean(config.driveId);
  return Boolean(config.filePath && (config.siteId || config.driveId));
}

export function urlAdminConsent(config: ConfigSharepoint, state: string): string {
  if (!config.tenantId || !config.clientId || !config.redirectUri) {
    throw new Error('Faltan SHAREPOINT_TENANT_ID, SHAREPOINT_CLIENT_ID o SHAREPOINT_REDIRECT_URI');
  }
  const url = new URL(
    `${LOGIN}/${encodeURIComponent(config.tenantId)}/adminconsent`,
  );
  url.searchParams.set('client_id', config.clientId);
  url.searchParams.set('redirect_uri', config.redirectUri);
  url.searchParams.set('state', state);
  return url.toString();
}

export function identificadorArchivo(config: ConfigSharepoint): string {
  if (config.itemId) return `sharepoint://item/${config.itemId}`;
  return `sharepoint://${config.siteId ?? 'site'}/${config.driveId ?? 'drive'}/${
    config.filePath ?? 'archivo'
  }`;
}

async function mensajeError(respuesta: Response, prefijo: string): Promise<string> {
  let detalle = `${respuesta.status} ${respuesta.statusText}`.trim();
  try {
    const cuerpo = (await respuesta.json()) as {
      error?: { message?: string; code?: string } | string;
      error_description?: string;
    };
    if (typeof cuerpo.error === 'string') detalle = cuerpo.error;
    else if (cuerpo.error?.message) detalle = cuerpo.error.message;
    else if (cuerpo.error_description) detalle = cuerpo.error_description;
  } catch {
    detalle = (await respuesta.text().catch(() => detalle)) || detalle;
  }
  return `${prefijo}: ${detalle}`.slice(0, 600);
}

export async function adquirirToken(config: ConfigSharepoint): Promise<string> {
  if (!config.tenantId || !config.clientId) {
    throw new Error('Faltan credenciales de SharePoint en el entorno');
  }

  const refresco = await leerRefreshToken();
  if (refresco) {
    try {
      return await adquirirTokenConRefresh(config, refresco);
    } catch {
      /* cae al flujo de aplicación */
    }
  }

  if (!config.clientSecret) {
    throw new Error('Faltan credenciales de SharePoint en el entorno');
  }

  const clave = `${config.tenantId}|${config.clientId}`;
  if (cache && cache.clave === clave && Date.now() < cache.expira) return cache.token;

  const cuerpo = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: 'https://graph.microsoft.com/.default',
  });
  const respuesta = await fetch(
    `${LOGIN}/${encodeURIComponent(config.tenantId)}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: cuerpo.toString(),
    },
  );
  if (!respuesta.ok) {
    throw new Error(await mensajeError(respuesta, 'No se pudo obtener el token de SharePoint'));
  }
  const datos = (await respuesta.json()) as { access_token?: string; expires_in?: number };
  if (!datos.access_token) throw new Error('Microsoft no devolvió un token de acceso');
  const margen = Math.max(60, (datos.expires_in ?? 3600) - 60);
  cache = { clave, token: datos.access_token, expira: Date.now() + margen * 1000 };
  return datos.access_token;
}

async function adquirirTokenConRefresh(
  config: ConfigSharepoint,
  refreshToken: string,
): Promise<string> {
  const cuerpo = new URLSearchParams({
    client_id: config.clientId ?? '',
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    scope: 'https://graph.microsoft.com/Files.Read.All',
  });
  const respuesta = await fetch(
    `${LOGIN}/${encodeURIComponent(config.tenantId ?? '')}/oauth2/v2.0/token`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: cuerpo.toString(),
    },
  );
  if (!respuesta.ok) {
    throw new Error(
      await mensajeError(respuesta, 'No se pudo renovar el token delegado de SharePoint'),
    );
  }
  const datos = (await respuesta.json()) as {
    access_token?: string;
    expires_in?: number;
    refresh_token?: string;
  };
  if (!datos.access_token) {
    throw new Error('Microsoft no devolvió un token de acceso delegado');
  }
  if (datos.refresh_token) {
    await guardarRefreshToken(datos.refresh_token);
  }
  const margen = Math.max(60, (datos.expires_in ?? 3600) - 60);
  cache = {
    clave: `refresh|${config.tenantId}|${config.clientId}`,
    token: datos.access_token,
    expira: Date.now() + margen * 1000,
  };
  return datos.access_token;
}

function rutaCodificada(ruta: string): string {
  return ruta
    .split('/')
    .filter(Boolean)
    .map((segmento) => encodeURIComponent(segmento))
    .join('/');
}

function urlBase(config: ConfigSharepoint): string {
  if (config.itemId) {
    if (config.siteId && config.driveId) {
      return `${GRAFICO}/v1.0/sites/${encodeURIComponent(config.siteId)}/drives/${encodeURIComponent(
        config.driveId,
      )}/items/${encodeURIComponent(config.itemId)}`;
    }
    if (config.driveId) {
      return `${GRAFICO}/v1.0/drives/${encodeURIComponent(config.driveId)}/items/${encodeURIComponent(
        config.itemId,
      )}`;
    }
    throw new Error('Para SHAREPOINT_ITEM_ID se requiere SHAREPOINT_SITE_ID y SHAREPOINT_DRIVE_ID');
  }

  if (!config.filePath) throw new Error('Falta SHAREPOINT_FILE_PATH');
  const ruta = rutaCodificada(config.filePath);
  if (config.siteId && config.driveId) {
    return `${GRAFICO}/v1.0/sites/${encodeURIComponent(config.siteId)}/drives/${encodeURIComponent(
      config.driveId,
    )}/root:/${ruta}`;
  }
  if (config.siteId) {
    return `${GRAFICO}/v1.0/sites/${encodeURIComponent(config.siteId)}/drive/root:/${ruta}`;
  }
  if (config.driveId) {
    return `${GRAFICO}/v1.0/drives/${encodeURIComponent(config.driveId)}/root:/${ruta}`;
  }
  throw new Error('Falta SHAREPOINT_SITE_ID o SHAREPOINT_DRIVE_ID');
}

function urlMetadatos(config: ConfigSharepoint): string {
  return `${urlBase(config)}?$select=name,size,lastModifiedDateTime`;
}

function urlDescarga(config: ConfigSharepoint): string {
  const base = urlBase(config);
  return config.itemId ? `${base}/content` : `${base}:/content`;
}

export async function obtenerMetadatos(
  config: ConfigSharepoint,
  token: string,
): Promise<MetadatosSharepoint> {
  const respuesta = await fetch(urlMetadatos(config), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!respuesta.ok) {
    throw new Error(await mensajeError(respuesta, 'No se pudo leer el archivo de SharePoint'));
  }
  const datos = (await respuesta.json()) as {
    name?: string;
    size?: number;
    lastModifiedDateTime?: string;
  };
  const fecha = new Date(datos.lastModifiedDateTime ?? 0);
  return {
    nombre: datos.name ?? config.filePath ?? config.itemId ?? 'archivo.xlsx',
    tamano: BigInt(datos.size ?? 0),
    modificado: Number.isNaN(fecha.getTime()) ? new Date(0) : fecha,
  };
}

export async function descargarArchivo(
  config: ConfigSharepoint,
  token: string,
): Promise<Buffer> {
  const respuesta = await fetch(urlDescarga(config), {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!respuesta.ok) {
    throw new Error(await mensajeError(respuesta, 'No se pudo descargar el archivo de SharePoint'));
  }
  return Buffer.from(await respuesta.arrayBuffer());
}

export function limpiarCacheToken(): void {
  cache = null;
}
