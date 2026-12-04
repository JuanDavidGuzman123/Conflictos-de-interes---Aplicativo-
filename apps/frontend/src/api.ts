import type {
  CalidadResumen,
  ClasificarPersonaRequest,
  ComparativaSincronizacion,
  DeclaracionDetalle,
  EstadoDeclaracion,
  EstadoRevision,
  EstructuraGerenciaDetalle,
  EstructuraOrganizacionalResumen,
  FiltroEstadoPersona,
  HistorialItem,
  HistorialRevisionDetalle,
  HojaOrigen,
  LoginRequest,
  OpcionesOrganizacion,
  OrdenPersonas,
  PersonaDetalle,
  PersonaOrganizacionalResumen,
  PrioridadRevision,
  ReclasificacionResultado,
  RevisionDetalle,
  SharePointEstado,
  SincronizacionDetalle,
  TipoRevision,
  UsuarioAutenticado,
  VersionDeclaracionDetalle,
} from '@conflictos/shared';

interface Health {
  status: string;
  timestamp: string;
}

function construirQuery(params: Record<string, string | number | undefined>): string {
  const search = new URLSearchParams();
  for (const [clave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === '' || (valor === 0 && clave === 'skip')) continue;
    search.set(clave, String(valor));
  }
  const texto = search.toString();
  return texto ? `?${texto}` : '';
}

async function request<T>(ruta: string, init?: RequestInit): Promise<T> {
  const respuesta = await fetch(`/api${ruta}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init?.body ? { 'Content-Type': 'application/json' } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (!respuesta.ok) {
    let mensaje = `Error ${respuesta.status} en ${ruta}`;
    try {
      const cuerpo = (await respuesta.json()) as { message?: string };
      if (cuerpo.message) mensaje = cuerpo.message;
    } catch {
      mensaje = `${mensaje}: ${await respuesta.text()}`;
    }
    throw new Error(mensaje);
  }
  return (await respuesta.json()) as T;
}

export const api = {
  health: () => request<Health>('/health'),
  auth: {
    login: (dto: LoginRequest) =>
      request<UsuarioAutenticado>('/auth/login', {
        method: 'POST',
        body: JSON.stringify(dto),
      }),
    logout: () => request<{ ok: boolean }>('/auth/logout', { method: 'POST' }),
    me: () => request<UsuarioAutenticado>('/auth/me'),
  },
  personas: (
    params: {
      skip?: number;
      take?: number;
      q?: string;
      categoria?: HojaOrigen;
      estado?: FiltroEstadoPersona;
      orden?: OrdenPersonas;
    } = {},
  ) => request<PersonaDetalle[]>(`/personas${construirQuery(params)}`),
  persona: (id: string) => request<PersonaDetalle>(`/personas/${encodeURIComponent(id)}`),
  declaraciones: (params: {
    skip?: number;
    take?: number;
    personaId?: string;
    hojaOrigen?: HojaOrigen;
    estado?: EstadoDeclaracion;
  } = {}) => request<DeclaracionDetalle[]>(`/declaraciones${construirQuery(params)}`),
  declaracion: (id: string) =>
    request<DeclaracionDetalle>(`/declaraciones/${encodeURIComponent(id)}`),
  versionesDeclaracion: (id: string) =>
    request<VersionDeclaracionDetalle[]>(`/declaraciones/${encodeURIComponent(id)}/versiones`),
  historial: (personaId: string) =>
    request<HistorialItem[]>(`/declaraciones/persona/${encodeURIComponent(personaId)}/historial`),
  revisiones: (params: {
    skip?: number;
    take?: number;
    estado?: EstadoRevision;
    tipo?: TipoRevision;
    prioridad?: PrioridadRevision;
    asignado?: string;
  } = {}) => request<RevisionDetalle[]>(`/revisiones${construirQuery(params)}`),
  revision: (id: string) => request<RevisionDetalle>(`/revisiones/${encodeURIComponent(id)}`),
  historialRevision: (id: string) =>
    request<HistorialRevisionDetalle[]>(`/revisiones/${encodeURIComponent(id)}/historial`),
  resolverRevision: (
    id: string,
    dto: {
      estado?: EstadoRevision;
      resolucion?: string;
      resueltoPor?: string;
      prioridad?: PrioridadRevision;
      asignadoA?: string | null;
    },
  ) =>
    request<RevisionDetalle>(`/revisiones/${encodeURIComponent(id)}`, {
      method: 'PATCH',
      body: JSON.stringify(dto),
    }),
  accionMasivaRevisiones: (dto: {
    ids: string[];
    estado: EstadoRevision;
    resolucion?: string;
    resueltoPor?: string;
    prioridad?: PrioridadRevision;
    asignadoA?: string | null;
  }) =>
    request<{ actualizadas: number }>('/revisiones/accion-masiva', {
      method: 'POST',
      body: JSON.stringify(dto),
    }),
  sincronizaciones: (take = 20) => request<SincronizacionDetalle[]>(`/sincronizaciones?take=${take}`),
  ultimaSincronizacion: () =>
    request<SincronizacionDetalle | null>('/sincronizaciones/ultima'),
  comparativaSincronizacion: () =>
    request<ComparativaSincronizacion>('/sincronizaciones/comparativa'),
  ejecutarSincronizacion: () =>
    request<{ iniciada: boolean; mensaje: string }>('/sincronizaciones/ejecutar', {
      method: 'POST',
    }),
  reintentarSincronizacion: (id: string) =>
    request<{ iniciada: boolean; mensaje: string }>(
      `/sincronizaciones/${encodeURIComponent(id)}/reintentar`,
      { method: 'POST' },
    ),
  calidad: () => request<CalidadResumen>('/calidad'),
  organizacion: {
    resumen: () => request<EstructuraOrganizacionalResumen>('/organizacion/resumen'),
    opciones: () => request<OpcionesOrganizacion>('/organizacion/opciones'),
    gerencia: (codigo: string) =>
      request<EstructuraGerenciaDetalle>(`/organizacion/gerencias/${encodeURIComponent(codigo)}`),
    personas: (params: {
      skip?: number;
      take?: number;
      q?: string;
      gerencia?: string;
      unidad?: string;
      estado?: 'ASIGNADA' | 'PENDIENTE';
    } = {}) => request<PersonaOrganizacionalResumen[]>(`/organizacion/personas${construirQuery(params)}`),
    clasificar: (id: string, dto: ClasificarPersonaRequest) =>
      request<PersonaOrganizacionalResumen>(
        `/organizacion/personas/${encodeURIComponent(id)}/clasificacion`,
        { method: 'PATCH', body: JSON.stringify(dto) },
      ),
    reclasificar: () =>
      request<ReclasificacionResultado>('/organizacion/reclasificar', { method: 'POST' }),
  },
  sharepointEstado: () => request<SharePointEstado>('/sharepoint/estado'),
  sharepointConsentir: () => request<{ url: string }>('/sharepoint/consentir'),
};

export type { Health };
