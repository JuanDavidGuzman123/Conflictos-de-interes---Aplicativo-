export interface ConfigSharepointRest {
  habilitado: boolean;
  host: string | null;
  sitePath: string | null;
  filePath: string | null;
  clientId: string | null;
  clientSecret: string | null;
  realm: string | null;
}

export interface MetadatosSharepoint {
  nombre: string;
  tamano: bigint;
  modificado: Date;
}

interface TokenCacheRest {
  clave: string;
  token: string;
  expira: number;
}

const ACS = 'https://accounts.accesscontrol.windows.net';
const RECURSO = '00000003-0000-0ff1-ce00-000000000000';

let cacheRest: TokenCacheRest | null = null;

function valor(variable: string): string | null {
  const texto = process.env[variable]?.trim();
  return texto ? texto : null;
}

export function leerConfigSharepointRest(): ConfigSharepointRest {
  return {
    habilitado: process.env.SHAREPOINT_REST_ENABLED === 'true',
    host: valor('SHAREPOINT_REST_HOST'),
    sitePath: valor('SHAREPOINT_REST_SITE_PATH'),
    filePath: valor('SHAREPOINT_REST_FILE_PATH'),
    clientId: valor('SHAREPOINT_REST_CLIENT_ID'),
    clientSecret: valor('SHAREPOINT_REST_CLIENT_SECRET'),
    realm: valor('SHAREPOINT_REST_REALM'),
  };
}

export function configuracionRestValida(config: ConfigSharepointRest): boolean {
  return Boolean(
    config.habilitado &&
      config.host &&
      config.sitePath &&
      config.filePath &&
      config.clientId &&
      config.clientSecret &&
      config.realm,
  );
}

export function identificadorArchivoRest(config: ConfigSharepointRest): string {
  return `sharepoint-rest://${config.host ?? 'host'}${config.sitePath ?? ''}${config.filePath ?? '/archivo.xlsx'}`;
}

function baseUrl(config: ConfigSharepointRest): string {
  if (!config.host || !config.sitePath) {
    throw new Error('Faltan SHAREPOINT_REST_HOST o SHAREPOINT_REST_SITE_PATH');
  }
  return `https://${config.host.replace(/^https?:\/\//, '').replace(/\/+$/, '')}${config.sitePath}`;
}

function rutaServidor(config: ConfigSharepointRest): string {
  if (!config.filePath) throw new Error('Falta SHAREPOINT_REST_FILE_PATH');
  const sitio = config.sitePath ?? '';
  const archivo = config.filePath.startsWith('/') ? config.filePath : `/${config.filePath}`;
  return `${sitio.replace(/\/+$/, '')}${archivo}`;
}

function codificarSegmento(segmento: string): string {
  return encodeURIComponent(segmento).replace(/'/g, '%27');
}

function rutaCodificada(ruta: string): string {
  return ruta
    .split('/')
    .filter(Boolean)
    .map(codificarSegmento)
    .join('/');
}

function urlArchivo(config: ConfigSharepointRest): string {
  const servidor = rutaServidor(config);
  return `${baseUrl(config)}/_api/web/GetFileByServerRelativeUrl('${rutaCodificada(servidor)}')`;
}

async function mensajeError(respuesta: Response, prefijo: string): Promise<string> {
  let detalle = `${respuesta.status} ${respuesta.statusText}`.trim();
  try {
    const texto = await respuesta.text();
    if (texto) detalle = texto.slice(0, 400);
  } catch {
    /* se conserva el estado HTTP */
  }
  return `${prefijo}: ${detalle}`.slice(0, 600);
}

export async function adquirirTokenRest(config: ConfigSharepointRest): Promise<string> {
  if (!config.clientId || !config.clientSecret || !config.realm) {
    throw new Error('Faltan credenciales de SharePoint App-Only en el entorno');
  }
  const clave = `${config.clientId}|${config.realm}`;
  if (cacheRest && cacheRest.clave === clave && Date.now() < cacheRest.expira) {
    return cacheRest.token;
  }

  const host = config.host?.replace(/^https?:\/\//, '').replace(/\/+$/, '');
  if (!host) throw new Error('Falta SHAREPOINT_REST_HOST');

  const cuerpo = new URLSearchParams({
    grant_type: 'client_credentials',
    client_id: `${config.clientId}@${config.realm}`,
    client_secret: config.clientSecret,
    resource: `${RECURSO}/${host}@${config.realm}`,
  });
  const respuesta = await fetch(
    `${ACS}/${encodeURIComponent(config.realm)}/tokens/OAuth/2`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: cuerpo.toString(),
    },
  );
  if (!respuesta.ok) {
    throw new Error(await mensajeError(respuesta, 'No se pudo obtener el token de SharePoint'));
  }
  const datos = (await respuesta.json()) as {
    access_token?: string;
    expires_in?: string;
  };
  if (!datos.access_token) throw new Error('SharePoint no devolvió un token de acceso');
  const segundos = Number(datos.expires_in ?? 3600);
  const margen = Math.max(60, (Number.isFinite(segundos) ? segundos : 3600) - 60);
  cacheRest = {
    clave,
    token: datos.access_token,
    expira: Date.now() + margen * 1000,
  };
  return datos.access_token;
}

export async function obtenerMetadatosRest(
  config: ConfigSharepointRest,
  token: string,
): Promise<MetadatosSharepoint> {
  const respuesta = await fetch(`${urlArchivo(config)}?$select=Name,Length,TimeLastModified`, {
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  });
  if (!respuesta.ok) {
    throw new Error(await mensajeError(respuesta, 'No se pudo leer el archivo de SharePoint'));
  }
  const datos = (await respuesta.json()) as {
    Name?: string;
    Length?: string | number;
    TimeLastModified?: string;
  };
  const fecha = new Date(datos.TimeLastModified ?? 0);
  return {
    nombre: datos.Name ?? config.filePath ?? 'archivo.xlsx',
    tamano: BigInt(Math.trunc(Number(datos.Length ?? 0))),
    modificado: Number.isNaN(fecha.getTime()) ? new Date(0) : fecha,
  };
}

export async function descargarArchivoRest(
  config: ConfigSharepointRest,
  token: string,
): Promise<Buffer> {
  const respuesta = await fetch(`${urlArchivo(config)}/$value`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!respuesta.ok) {
    throw new Error(await mensajeError(respuesta, 'No se pudo descargar el archivo de SharePoint'));
  }
  return Buffer.from(await respuesta.arrayBuffer());
}

export function limpiarCacheTokenRest(): void {
  cacheRest = null;
}
