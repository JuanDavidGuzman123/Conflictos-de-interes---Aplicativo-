export type HojaOrigen =
  | 'ADM_ACTIVOS'
  | 'ADM_RETIRADOS'
  | 'PASANTES_PRACTICANTES'
  | 'F_VENTA_NOMINA'
  | 'F_VENTA_RETIRADOS'
  | 'OTROS_TERCEROS'
  | 'IDENTIFICACION';

export type EstadoDeclaracion = 'VALIDA' | 'PENDIENTE_REVISION';

export type EstadoRevision = 'PENDIENTE' | 'RESUELTO' | 'DESCARTADO';

export type PrioridadRevision = 'BAJA' | 'MEDIA' | 'ALTA';

export type TipoRevision =
  | 'CEDULA_ANOMALA'
  | 'NOMBRE_MULTIPLE_CEDULA'
  | 'MISMO_NOMBRE_VARIAS_CEDULAS'
  | 'DUPLICADO'
  | 'DESPLAZAMIENTO_NO_RECUPERABLE'
  | 'CRUCE_ENTRE_HOJAS'
  | 'REGISTRO_HISTORICO'
  | 'MOVIMIENTO_ENTRE_HOJAS'
  | 'ACTIVO_Y_RETIRADO'
  | 'FECHA_AMBIGUA'
  | 'FECHA_INVALIDA'
  | 'ANIO_INCONSISTENTE'
  | 'FORMULA_EXTERNA'
  | 'CAMPOS_INCOMPLETOS'
  | 'DECLARACION_SIN_DECLARADO'
  | 'DECLARADO_SIN_CONFLICTO'
  | 'CARGO_SIN_CLASIFICAR'
  | 'OTRO';

export const ESTADOS_REVISION: readonly EstadoRevision[] = [
  'PENDIENTE',
  'RESUELTO',
  'DESCARTADO',
];

export const PRIORIDADES_REVISION: readonly PrioridadRevision[] = ['BAJA', 'MEDIA', 'ALTA'];

export const TIPOS_REVISION: readonly TipoRevision[] = [
  'CEDULA_ANOMALA',
  'NOMBRE_MULTIPLE_CEDULA',
  'MISMO_NOMBRE_VARIAS_CEDULAS',
  'DUPLICADO',
  'DESPLAZAMIENTO_NO_RECUPERABLE',
  'CRUCE_ENTRE_HOJAS',
  'REGISTRO_HISTORICO',
  'MOVIMIENTO_ENTRE_HOJAS',
  'ACTIVO_Y_RETIRADO',
  'FECHA_AMBIGUA',
  'FECHA_INVALIDA',
  'ANIO_INCONSISTENTE',
  'FORMULA_EXTERNA',
  'CAMPOS_INCOMPLETOS',
  'DECLARACION_SIN_DECLARADO',
  'DECLARADO_SIN_CONFLICTO',
  'CARGO_SIN_CLASIFICAR',
  'OTRO',
];

export function esEstadoRevision(valor: unknown): valor is EstadoRevision {
  return typeof valor === 'string' && ESTADOS_REVISION.includes(valor as EstadoRevision);
}

export function esPrioridadRevision(valor: unknown): valor is PrioridadRevision {
  return typeof valor === 'string' && PRIORIDADES_REVISION.includes(valor as PrioridadRevision);
}

export function esTipoRevision(valor: unknown): valor is TipoRevision {
  return typeof valor === 'string' && TIPOS_REVISION.includes(valor as TipoRevision);
}

export type EstadoSincronizacion = 'EN_CURSO' | 'COMPLETADA' | 'FALLIDA' | 'ABORTADA';

export type FiltroEstadoPersona = 'VIGENTE' | 'HISTORICO';

export type OrdenPersonas = 'RELEVANCIA' | 'RECIENTE' | 'NOMBRE' | 'CEDULA';

export const ORDENES_PERSONAS: readonly OrdenPersonas[] = [
  'RELEVANCIA',
  'RECIENTE',
  'NOMBRE',
  'CEDULA',
] as const;


export type RolUsuario = 'ADMINISTRADOR';

export interface LoginRequest {
  email: string;
  password: string;
}

export interface UsuarioAutenticado {
  id: string;
  email: string;
  nombre: string;
  rol: RolUsuario;
}

export type CoincidenciaPersona = 'CEDULA' | 'CODIGO' | 'NOMBRE' | 'FUZZY';

export interface PersonaResumen {
  id: string;
  cedulaNormalizada: string | null;
  nombreCanonical: string | null;
  nombres: string[];
  categoriaOrigen: HojaOrigen[];
  estadoOficial: string | null;
  vistoEnUltimaSync: boolean;
  coincidencia?: CoincidenciaPersona;
}

export interface DeclaracionResumen {
  id: string;
  personaId: string;
  codigo: string | null;
  hojaOrigen: HojaOrigen;
  filaOrigen: number | null;
  fechaDeclaracion: string | null;
  cargoDeclarante: string | null;
  nombreDeclarado: string | null;
  tipoConflicto: string | null;
  estadoDeclaracion: EstadoDeclaracion;
  varianteLayout: string | null;
}

export interface RevisionResumen {
  id: string;
  tipoRevision: string;
  estado: EstadoRevision;
  prioridad: PrioridadRevision;
  asignadoA: string | null;
  hojaOrigen: HojaOrigen | null;
  filaOrigen: number | null;
  motivo: string;
}

export interface PersonaDetalle {
  id: string;
  cedulaNormalizada: string | null;
  cedulaCruda: string | null;
  nombres: string[];
  nombreCanonical: string | null;
  cargoActual: string | null;
  tipoPersona: string | null;
  categoriaOrigen: HojaOrigen[];
  estadoOrigen: string | null;
  estadoOficial: string | null;
  vistoEnUltimaSync: boolean;
  createdAt: string;
  updatedAt: string;
  coincidencia?: CoincidenciaPersona;
  declaraciones?: DeclaracionDetalle[];
  revisiones?: RevisionDetalle[];
}

export interface VersionDeclaracionDetalle {
  id: string;
  declaracionId: string;
  numeroVersion: number;
  hashContenido: string;
  datosDeclaracion: unknown;
  motivo: string | null;
  createdAt: string;
}

export interface DeclaracionDetalle {
  id: string;
  personaId: string;
  codigo: string | null;
  hojaOrigen: HojaOrigen;
  filaOrigen: number | null;
  numeroCarpeta: string | null;
  cedulaDeclarante: string | null;
  nombreDeclarante: string | null;
  cargoDeclarante: string | null;
  proceso: string | null;
  subproceso: string | null;
  municipio: string | null;
  fechaDeclaracion: string | null;
  anioDeclarado: number | null;
  relacionoConflicto: string | null;
  nombreDeclarado: string | null;
  cedulaDeclarado: string | null;
  cargoDeclarado: string | null;
  tipoConflicto: string | null;
  impedimento: string | null;
  sitioVenta: string | null;
  existeConflicto: string | null;
  medicion: string | null;
  claveNatural: string;
  hashContenido: string;
  ocurrencia: number;
  varianteLayout: string | null;
  estadoDeclaracion: EstadoDeclaracion;
  vistoEnUltimaSync: boolean;
  datosCrudos: unknown;
  datosDeclaracion: unknown;
  createdAt: string;
  updatedAt: string;
  versiones?: VersionDeclaracionDetalle[];
  revisiones?: RevisionDetalle[];
}

export interface RevisionDetalle {
  id: string;
  tipoRevision: TipoRevision;
  estado: EstadoRevision;
  prioridad: PrioridadRevision;
  asignadoA: string | null;
  hojaOrigen: HojaOrigen | null;
  filaOrigen: number | null;
  cedulaDetectada: string | null;
  codigoDetectado: string | null;
  personaId: string | null;
  declaracionId: string | null;
  sincronizacionId: string | null;
  motivo: string;
  datosCrudos: unknown;
  datosNormalizados: unknown;
  resolucion: string | null;
  resueltoPor: string | null;
  resueltoEn: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface HistorialRevisionDetalle {
  id: string;
  accion: string;
  razon: string | null;
  usuario: string | null;
  createdAt: string;
}

export interface ErrorSincronizacionDetalle {
  id: string;
  sincronizacionId: string;
  hojaOrigen: HojaOrigen | null;
  filaOrigen: number | null;
  codigoError: string;
  mensaje: string;
  createdAt: string;
}

export interface SincronizacionDetalle {
  id: string;
  archivoRuta: string;
  archivoHash: string;
  archivoTamano: string | null;
  archivoMtime: string | null;
  estado: EstadoSincronizacion;
  inicio: string;
  fin: string | null;
  filasLeidas: number;
  filasInsertadas: number;
  filasActualizadas: number;
  filasVersionadas: number;
  duplicadosDetectados: number;
  revisionesCreadas: number;
  mensaje: string | null;
  errores?: ErrorSincronizacionDetalle[];
}

export interface ComparativaSincronizacion {
  actual: SincronizacionDetalle | null;
  anterior: SincronizacionDetalle | null;
  diferencias: Array<{
    campo: string;
    etiqueta: string;
    actual: number;
    anterior: number;
    delta: number;
  }>;
}

export interface HistorialItem {
  id: string;
  fechaDeclaracion: string | null;
  nombreDeclarante: string | null;
  cedulaDeclarante: string | null;
  cargoDeclarante: string | null;
  nombreDeclarado: string | null;
  tipoConflicto: string | null;
  cargoDeclarado: string | null;
  proceso: string | null;
  subproceso: string | null;
  municipio: string | null;
  hojaOrigen: HojaOrigen;
  estadoDeclaracion: EstadoDeclaracion;
  posicion: number;
  esDerivado: boolean;
}

export interface CalidadResumen {
  generadoEn: string;
  totales: {
    personas: number;
    declaraciones: number;
    revisionesPendientes: number;
    versiones: number;
  };
  alertas: {
    cedulasDuplicadas: number;
    nombresDuplicados: number;
    declaracionesIncompletas: number;
    declaracionesSinRelacion: number;
  };
  duplicadosCedula: Array<{ cedula: string; total: number }>;
  duplicadosNombre: Array<{ nombre: string; total: number }>;
  coberturaPorHoja: Array<{ hoja: HojaOrigen; total: number }>;
  revisionesPorTipo: Array<{ tipo: TipoRevision; total: number }>;
}

export type TipoUnidadOrganizacional = 'GERENCIA' | 'AREA';

export type EstadoClasificacionOrganizacional = 'ASIGNADA' | 'PENDIENTE';

export type FuenteClasificacionOrganizacional = 'AUTOMATICA' | 'ADMINISTRATIVA';

export interface UnidadOrganizacionalResumen {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoUnidadOrganizacional;
  padreCodigo: string | null;
  personas: number;
  declaraciones: number;
}

export interface EstructuraOrganizacionalResumen {
  generadoEn: string;
  totales: {
    personas: number;
    declaraciones: number;
    personasAsignadas: number;
    personasPendientes: number;
    declaracionesAsignadas: number;
    declaracionesPendientes: number;
    cobertura: number;
  };
  gerencias: UnidadOrganizacionalResumen[];
}

export interface EstructuraGerenciaDetalle {
  gerencia: UnidadOrganizacionalResumen;
  areas: UnidadOrganizacionalResumen[];
}

export interface UnidadAsignadaResumen {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoUnidadOrganizacional;
}

export interface AsignacionOrganizacionalResumen {
  id: string;
  estado: EstadoClasificacionOrganizacional;
  fuente: FuenteClasificacionOrganizacional;
  confianza: number;
  motivo: string | null;
  cargoDetectado: string | null;
  unidad: UnidadAsignadaResumen | null;
  gerencia: UnidadAsignadaResumen | null;
}

export interface PersonaOrganizacionalResumen {
  id: string;
  cedulaNormalizada: string | null;
  nombreCanonical: string | null;
  categoriaOrigen: HojaOrigen[];
  vistoEnUltimaSync: boolean;
  asignacion: AsignacionOrganizacionalResumen | null;
}

export interface OpcionUnidadOrganizacional {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoUnidadOrganizacional;
  padreCodigo: string | null;
  gerenciaCodigo: string;
  gerenciaNombre: string;
}

export interface OpcionesOrganizacion {
  unidades: OpcionUnidadOrganizacional[];
}

export interface ClasificarPersonaRequest {
  unidadId?: string | null;
  unidadCodigo?: string | null;
  motivo?: string;
  cargo?: string;
}

export interface ReclasificacionResultado {
  personas: number;
  asignadas: number;
  pendientes: number;
}

export const HOJAS_PERSONAS: readonly HojaOrigen[] = [
  'ADM_ACTIVOS',
  'ADM_RETIRADOS',
  'PASANTES_PRACTICANTES',
  'F_VENTA_NOMINA',
  'F_VENTA_RETIRADOS',
  'OTROS_TERCEROS',
  'IDENTIFICACION',
] as const;

export const CATEGORIAS_PERSONA: readonly HojaOrigen[] = HOJAS_PERSONAS.filter(
  (hoja) => hoja !== 'IDENTIFICACION',
);

export const FILA_ENCABEZADO: Record<HojaOrigen, number> = {
  ADM_ACTIVOS: 4,
  ADM_RETIRADOS: 4,
  PASANTES_PRACTICANTES: 4,
  F_VENTA_NOMINA: 4,
  F_VENTA_RETIRADOS: 4,
  OTROS_TERCEROS: 4,
  IDENTIFICACION: 2,
};

export function normalizeCedula(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const digits = String(value).replace(/\D/g, '');
  return digits.length > 0 ? digits : null;
}

export function normalizeTexto(value: unknown): string | null {
  if (value === null || value === undefined) return null;
  const text = String(value).trim().replace(/\s+/g, ' ');
  if (text === '' || /^(n\/a|na|-)$/i.test(text)) return null;
  return text;
}

export function normalizeFecha(value: unknown): Date | null {
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value !== 'string') return null;

  const text = value.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(text);
  if (iso) {
    const date = new Date(Number(iso[1]), Number(iso[2]) - 1, Number(iso[3]));
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const latino = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(text);
  if (latino) {
    const date = new Date(Number(latino[3]), Number(latino[2]) - 1, Number(latino[1]));
    if (
      date.getFullYear() === Number(latino[3]) &&
      date.getMonth() === Number(latino[2]) - 1 &&
      date.getDate() === Number(latino[1])
    ) {
      return date;
    }
  }

  return null;
}

function stableStringify(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stableStringify).join(',')}]`;
  const record = value as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return `{${keys.map((key) => `${JSON.stringify(key)}:${stableStringify(record[key])}`).join(',')}}`;
}

export function computeHashContenido(value: unknown): string {
  const text = stableStringify(value);
  let hash = 2166136261;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export type SharePointConsentimiento =
  | 'NO_CONFIGURADO'
  | 'PENDIENTE'
  | 'ACTIVO'
  | 'ERROR';

export interface SharePointEstado {
  habilitado: boolean;
  origen: 'sharepoint' | 'sharepoint-rest' | 'archivo-local';
  tenantId: string | null;
  clientId: string | null;
  clientSecretConfigurado: boolean;
  redirectUri: string | null;
  siteId: string | null;
  driveId: string | null;
  filePath: string | null;
  itemId: string | null;
  permisosSolicitados: string[];
  consentimiento: SharePointConsentimiento;
  detalle: string | null;
  urlConsentimiento: string | null;
  archivo: {
    nombre: string;
    tamano: number | null;
    modificado: string | null;
  } | null;
}
