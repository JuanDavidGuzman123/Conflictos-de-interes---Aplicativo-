import { UNIDADES_POR_CODIGO } from './organizacion.catalogo';

export interface DeclaracionClasificable {
  proceso: string | null;
  subproceso: string | null;
  cargoDeclarante: string | null;
  hojaOrigen: string;
  fechaDeclaracion?: Date | string | null;
}

export interface ClasificacionOrganizacional {
  codigo: string | null;
  confianza: number;
  motivo: string;
  cargoDetectado: string | null;
}

interface Evidencia {
  codigo: string;
  confianza: number;
  motivo: string;
}

const DIACRITICOS = /[\u0300-\u036f]/g;

export function normalizarTextoOrganizacional(valor: string | null | undefined): string {
  if (!valor) return '';
  return valor
    .normalize('NFD')
    .replace(DIACRITICOS, '')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, ' ')
    .trim();
}

function mapa(pares: Array<[string, string]>): Map<string, string> {
  return new Map(pares.map(([clave, codigo]) => [normalizarTextoOrganizacional(clave), codigo]));
}

const SUBPROCESOS = mapa([
  ['COMERCIALIZACIÓN', 'GC-COMERCIALIZACION'],
  ['MERCADEO Y COMUNICACIONES', 'GC-MERCADEO'],
  ['MERCADEO', 'GC-MERCADEO'],
  ['RECURSOS FINANCIEROS', 'GF-FINANCIERA'],
  ['CONTABILIDAD', 'GF-CONTABILIDAD'],
  ['CONVENIOS', 'GF-CONVENIOS'],
  ['CARTERA', 'GF-CARTERA'],
  ['FINANCIERA', 'GF-FINANCIERA'],
  ['INFRAESTRUCTURA', 'GAD-INFRAESTRUCTURA'],
  ['HARDWARE', 'GT-INFRAESTRUCTURA'],
  ['SOFTWARE', 'GT-SOFTWARE'],
  ['TELECOMUNICACIONES', 'GT-TELECOM'],
  ['CCTV', 'GT-CCTV'],
  ['RECURSOS HUMANOS', 'GAD-TALENTO'],
  ['NÓMINA', 'GAD-NOMINA'],
  ['SERVICIO AL CLIENTE', 'GCS-SERVICIO'],
  ['CONTROL INTERNO', 'GAU-CONTROL'],
  ['AUDITORÍA', 'GAU-INTERNA'],
  ['AUDITORIA', 'GAU-INTERNA'],
  ['PROYECTOS', 'GI-PROYECTOS'],
  ['GESTIÓN DE JSA', 'GJ-JSA'],
  ['GESTIÓN CONTRACTUAL', 'GJ-CONTRACTUAL'],
  ['GESTIÓN LEGAL', 'GJ-LEGAL'],
  ['COMPRAS', 'GAD-ABASTECIMIENTOS'],
  ['COMPRAS Y ARRIENDOS', 'GAD-ABASTECIMIENTOS'],
  ['ARRIENDOS', 'GAD-ARRIENDOS'],
  ['ESCRUTINIO', 'GAD-ESCRUTINIO'],
  ['GESTIÓN DOCUMENTAL', 'GAD-DOCUMENTAL'],
  ['SGSST', 'GCS-SIG'],
  ['SST', 'GCS-SIG'],
  ['CUMPLIMIENTO', 'GCS-CUMPLIMIENTO'],
  ['CALIDAD', 'GCS-SIG'],
  ['ADMINISTRATIVA', 'GAD-ADMINISTRACION'],
  ['ESTRATÉGICA', 'GC-ESTRATEGICA'],
  ['OPERACIONES', 'GC-OPERACIONES'],
]);

const PROCESOS = mapa([
  ['GERENCIA GENERAL', 'GG-STAFF'],
  ['GERENCIA COMERCIAL', 'GC-COMERCIALIZACION'],
  ['GESTIÓN COMERCIAL', 'GC-COMERCIALIZACION'],
  ['GERENCIA DE VENTAS', 'GC-COMERCIALIZACION'],
  ['GERENCIA DE NEGOCIOS', 'GC-COMERCIALIZACION'],
  ['DIRECCIÓN DE NEGOCIOS', 'GC-COMERCIALIZACION'],
  ['NEGOCIOS', 'GC-COMERCIALIZACION'],
  ['COMERCIAL', 'GC-COMERCIALIZACION'],
  ['OPERACIONES', 'GC-OPERACIONES'],
  ['GERENCIA ADMINISTRATIVA', 'GAD'],
  ['DIRECCIÓN ADMINISTRATIVA', 'GAD'],
  ['ADMINISTRATIVO', 'GAD-ADMINISTRACION'],
  ['ADMINISTRATIVA', 'GAD-ADMINISTRACION'],
  ['GERENCIA FINANCIERA', 'GF'],
  ['GERENCIA FINANCIERA Y CONTABLE', 'GF'],
  ['GESTIÓN FINANCIERA Y CONTABLE', 'GF'],
  ['RECURSOS FINANCIEROS', 'GF-FINANCIERA'],
  ['CONTABILIDAD', 'GF-CONTABILIDAD'],
  ['CARTERA', 'GF-CARTERA'],
  ['CONVENIO', 'GF-CONVENIOS'],
  ['CONVENIOS', 'GF-CONVENIOS'],
  ['GERENCIA TICS', 'GT'],
  ['TICS', 'GT-COORDINACION'],
  ['GESTIÓN DE SISTEMAS Y COMUNICACIONES', 'GT'],
  ['CCTV', 'GT-CCTV'],
  ['MONITOREO', 'GT-CCTV'],
  ['GERENCIA DE AUDITORÍA', 'GAU'],
  ['GERENCIA DE AUDITORIA', 'GAU'],
  ['AUDITORÍA', 'GAU-INTERNA'],
  ['AUDITORIA', 'GAU-INTERNA'],
  ['ASEGURAMIENTO Y CONTROL', 'GAU'],
  ['GERENCIA DE CUMPLIMIENTO Y SIG', 'GCS'],
  ['CUMPLIMIENTO', 'GCS-CUMPLIMIENTO'],
  ['GERENCIA JURÍDICA Y CUMPLIMIENTO', 'GJ'],
  ['GERENCIA JURÍDICA', 'GJ'],
  ['GERENCIA JURIDICA', 'GJ'],
  ['DIRECCIÓN JURÍDICA', 'GJ'],
  ['JURÍDICA', 'GJ'],
  ['JURIDICA', 'GJ'],
  ['GESTIÓN JURÍDICA', 'GJ'],
  ['GERENCIA DE INNOVACIÓN Y DESARROLLO', 'GI'],
  ['GERENCIA DE INNOVACION Y DESARROLLO', 'GI'],
  ['GESTIÓN DE INNOVACIÓN Y DESARROLLO', 'GI'],
  ['GESTIÓN DE INNOVACIÓN', 'GI'],
  ['PROYECTOS', 'GI-PROYECTOS'],
  ['GESTIÓN DE ABASTECIMIENTOS', 'GAD-ABASTECIMIENTOS'],
  ['ABASTECIMIENTO', 'GAD-ABASTECIMIENTOS'],
  ['COMPRAS', 'GAD-ABASTECIMIENTOS'],
  ['ARRIENDOS', 'GAD-ARRIENDOS'],
  ['INFRAESTRUCTURA', 'GAD-INFRAESTRUCTURA'],
  ['GESTIÓN DE TALENTO HUMANO', 'GAD-TALENTO'],
  ['TALENTO HUMANO', 'GAD-TALENTO'],
  ['DIRECCIÓN DE TALENTO HUMANO', 'GAD-TALENTO'],
  ['RECURSOS HUMANOS', 'GAD-TALENTO'],
  ['CAPACITACIÓN', 'GAD-TALENTO'],
  ['NÓMINA', 'GAD-NOMINA'],
  ['NOMINA', 'GAD-NOMINA'],
  ['MERCADEO', 'GC-MERCADEO'],
  ['SERVICIO AL CLIENTE', 'GCS-SERVICIO'],
  ['SERVICO AL CLIENTE', 'GCS-SERVICIO'],
  ['GESTIÓN OPERATIVA', 'GAD'],
  ['SST', 'GCS-SIG'],
  ['APOYO CORPORATIVO SST', 'GCS-SIG'],
  ['GESTIÓN ESTRATÉGICA', 'GC-ESTRATEGICA'],
  ['CONTRATACIÓN', 'GJ-CONTRACTUAL'],
]);

const CARGO_REGLAS: Array<[RegExp, string]> = [
  [/\bGERENTE GENERAL\b/, 'GG-STAFF'],
  [/\bGERENTE ADMINISTRATIV/, 'GAD'],
  [/\bGERENTE FINANCIER/, 'GF'],
  [/\bGERENTE COMERCIAL\b/, 'GC'],
  [/\bGERENTE DE TICS\b|\bGERENTE TICS\b/, 'GT'],
  [/\bGERENTE DE CUMPLIMIENTO\b/, 'GCS'],
  [/\bGERENTE DE NEGOCIOS\b/, 'GC-COMERCIALIZACION'],
  [/\bBETPLAY\b/, 'GC-BETPLAY'],
  [
    /\b(COLOCADOR|CORRESPONSAL|GANA GANA|GGPLUS|PLAN 15|TAT|MOVIL|MOTO CARRO|MOTOCARRO|TROPA)\b/,
    'GC-COLOCADORES',
  ],
  [/\bCONTACT CENTER\b|\bCONTAC CENTER\b/, 'GC-LOCALIZADOS'],
  [/\bRASPA Y LISTO\b|\bPREMIOS\b|\bLOTERIAS\b/, 'GC-SERVICIOS'],
  [/\bRECAUDADOR\b/, 'GC-SERVICIOS'],
  [/\bMERCADEO\b|\bMARKETING\b|\bCOMUNICACION|\bDISENO GRAFICO\b|\bREDES SOCIALES\b|\bAUDIOVISUAL\b/, 'GC-MERCADEO'],
  [/\bPRODUCTO\b/, 'GC-PRODUCTO'],
  [/\bPROCESAMIENTO DE DATOS\b/, 'GC-DATOS'],
  [/\bINFORMACION COMERCIAL\b/, 'GC-ESTRATEGICA'],
  [/\bSOFTWARE\b|\bDESARROLL|\bDESARROLLADOR/, 'GT-SOFTWARE'],
  [/\bHARDWARE\b|\bREDES\b/, 'GT-INFRAESTRUCTURA'],
  [/\bTELECOMUNICACIONES\b/, 'GT-TELECOM'],
  [/\bMONITOREO\b|\bCCTV\b/, 'GT-CCTV'],
  [/\bTICS\b|\bSISTEMAS\b/, 'GT-COORDINACION'],
  [/\bTESORER|\bBANCOS\b|\bRECURSOS FINANCIEROS\b/, 'GF-FINANCIERA'],
  [/\bCONTABLE\b|\bCONTABILIDAD\b/, 'GF-CONTABILIDAD'],
  [/\bCARTERA\b|\bRECAUDOS\b/, 'GF-CARTERA'],
  [/\bCONVENIOS\b/, 'GF-CONVENIOS'],
  [/\bNOMINA\b/, 'GAD-NOMINA'],
  [/\bTALENTO\b|\bRECURSOS HUMANOS\b|\bSELECCION\b|\bPSICOLOG|\bCAPACITACION\b/, 'GAD-TALENTO'],
  [/\bCOMPRAS\b|\bABASTECIMIENTO\b|\bPROVEEDOR\b|\bLOGISTICO\b/, 'GAD-ABASTECIMIENTOS'],
  [/\bALMACEN\b/, 'GAD-ALMACEN'],
  [/\bARRIENDO|\bARRENDADOR\b/, 'GAD-ARRIENDOS'],
  [/\bACTIVOS\b|\bFACTURACION\b/, 'GAD-ACTIVOS'],
  [/\bMANTENIMIENTO\b/, 'GAD-MANTENIMIENTO'],
  [/\bPARQUE AUTOMOTOR\b|\bCONDUCTOR\b/, 'GAD-PARQUE'],
  [/\bSERVICIOS GENERALES\b/, 'GAD-SERVICIOS'],
  [/\bSEGURIDAD\b/, 'GAD-SEGURIDAD'],
  [/\bDOCUMENTAL\b|\bPAPELERIA\b|\bCORRESPONDENCIA\b/, 'GAD-DOCUMENTAL'],
  [/\bATENCION CORPORATIVA\b/, 'GAD-ATENCION'],
  [/\bESCRUTINIO\b/, 'GAD-ESCRUTINIO'],
  [/\bINSPECCION DE OBRA\b/, 'GAD-INFRAESTRUCTURA'],
  [/\bCONTROL INTERNO\b/, 'GAU-CONTROL'],
  [/\bAUDITOR OPERATIVO\b|\bAUDITORIA OPERATIVA\b/, 'GAU-OPERATIVA'],
  [/\bAUDITOR|\bAUDITORIA\b/, 'GAU-INTERNA'],
  [/\bCUMPLIMIENTO\b|\bRIESGOS\b|\bINVESTIGACIONES\b/, 'GCS-CUMPLIMIENTO'],
  [/\bSIG\b|\bCALIDAD\b|\bSST\b/, 'GCS-SIG'],
  [/\bSERVICIO AL CLIENTE\b|\bSAC\b|\bEJECUTIVO SERVICIO\b/, 'GCS-SERVICIO'],
  [/\bCONTRACTUAL\b|\bCONTRATACION\b/, 'GJ-CONTRACTUAL'],
  [/\bJSA\b/, 'GJ-JSA'],
  [/\bJURIDIC|\bLEGAL\b|\bABOGAD/, 'GJ-JURIDICA'],
  [/\bPROYECTOS\b/, 'GI-PROYECTOS'],
  [/\bADMINISTRATIV/, 'GAD-ADMINISTRACION'],
  [/\bOPERACIONES\b/, 'GC-OPERACIONES'],
  [
    /\bCOMERCIAL\b|\bVENTA\b|\bVENDEDOR\b|\bASESOR DE APOYO\b|\bASESOR CENTRO\b|\bADMINISTRADOR DE OFICINA\b|\bADMINISTRADORA DE OFICINA\b|\bGESTOR COMERCIAL\b|\bLIDER COMERCIAL\b|\bJEFE COMERCIAL\b|\bCOORDINADOR COMERCIAL\b|\bEJECUTIVO COMERCIAL\b/,
    'GC-COMERCIALIZACION',
  ],
  [/\bAUXILIAR DE APOYO\b|\bASESOR MOVIL\b|\bASESOR DE VENTA\b/, 'GC-COMERCIALIZACION'],
];

const MUNICIPIOS = new Set(
  [
    'IBAGUE',
    'ESPINAL',
    'MELGAR',
    'MARIQUITA',
    'HONDA',
    'LIBANO',
    'CHAPARRAL',
    'GUAMO',
    'FRESNO',
    'LERIDA',
    'SALDANA',
    'CARMEN DE APICALA',
    'PURIFICACION',
    'CHICORAL',
    'NATAGAIMA',
    'ROVIRA',
    'VENADILLO',
    'FLANDES',
    'PRADO',
    'CAJAMARCA',
    'ALVARADO',
    'ICONONZO',
    'PLANADAS',
    'COYAIMA',
    'SAN LUIS',
    'DOLORES',
    'ORTEGA',
    'ATACO',
    'ARMERO',
    'ARMERO GUAYABAL',
    'PALOCABILDO',
    'SAN ANTONIO',
    'AMBALEMA',
    'VALLE DE SAN JUAN',
    'CASTILLA',
    'CASABIANCA',
    'VILLAHERMOSA',
    'RIOBLANCO',
    'ANZOATEGUI',
    'DOIMA',
    'GAITANIA',
    'COELLO',
    'FALAN',
    'RONCESVALLES',
    'RONCES VALLES',
    'CUNDAY',
    'SUAREZ',
    'PIEDRAS',
    'HERVEO',
    'PAYANDE',
    'SANTA ISABEL',
    'ALPUJARRA',
    'VILLARRICA',
    'MURILLO',
    'SAN JUAN DE LA CHINA',
    'TRES ESQUINAS',
    'PLAYARICA',
    'PLAYARRICA',
    'PLYARRICA',
    'GUAYABAL',
    'GUALANDAY',
    'LENDA',
    'NEIVA',
    'BOGOTA',
    'CALI',
    'ARMENIA',
    'LA DORADA',
  ].map(normalizarTextoOrganizacional),
);

const HOJAS_VENTA = new Set(['F_VENTA_NOMINA', 'F_VENTA_RETIRADOS']);

function esUbicacionComercial(normalizado: string): boolean {
  if (!normalizado) return false;
  if (normalizado.includes('OFICINA')) return true;
  for (const municipio of MUNICIPIOS) {
    if (normalizado === municipio || normalizado.startsWith(`${municipio} `)) return true;
  }
  return false;
}

export function clasificarCargo(cargo: string | null | undefined): string | null {
  const normalizado = normalizarTextoOrganizacional(cargo);
  if (!normalizado) return null;
  for (const [patron, codigo] of CARGO_REGLAS) {
    if (patron.test(normalizado)) return codigo;
  }
  return null;
}

function evidenciaDeclaracion(declaracion: DeclaracionClasificable): Evidencia | null {
  const subproceso = normalizarTextoOrganizacional(declaracion.subproceso);
  const proceso = normalizarTextoOrganizacional(declaracion.proceso);

  const porSubproceso = SUBPROCESOS.get(subproceso);
  if (porSubproceso) {
    return {
      codigo: porSubproceso,
      confianza: 100,
      motivo: `Subproceso reconocido: ${declaracion.subproceso?.trim()}`,
    };
  }

  const porProceso = PROCESOS.get(proceso);
  if (porProceso) {
    return {
      codigo: porProceso,
      confianza: 80,
      motivo: `Proceso reconocido: ${declaracion.proceso?.trim()}`,
    };
  }

  const hojaEsVenta = HOJAS_VENTA.has(declaracion.hojaOrigen);
  const porCargo = clasificarCargo(declaracion.cargoDeclarante);
  const ubicacion = esUbicacionComercial(proceso);

  if (ubicacion && (hojaEsVenta || porCargo === 'GC-COMERCIALIZACION')) {
    return {
      codigo: 'GC-COMERCIALIZACION',
      confianza: 65,
      motivo: 'Ubicación u oficina con actividad comercial',
    };
  }

  if (porCargo) {
    return {
      codigo: porCargo,
      confianza: 50,
      motivo: `Cargo compatible: ${declaracion.cargoDeclarante?.trim()}`,
    };
  }

  if (ubicacion) {
    return {
      codigo: 'GC-COMERCIALIZACION',
      confianza: 45,
      motivo: 'Ubicación u oficina comercial sin cargo específico',
    };
  }

  if (hojaEsVenta && declaracion.hojaOrigen !== 'PASANTES_PRACTICANTES') {
    return {
      codigo: 'GC-COMERCIALIZACION',
      confianza: 35,
      motivo: 'Hoja de venta sin area explicita',
    };
  }

  return null;
}

function fechaOrden(declaracion: DeclaracionClasificable): number {
  if (!declaracion.fechaDeclaracion) return 0;
  const fecha = new Date(declaracion.fechaDeclaracion);
  return Number.isNaN(fecha.getTime()) ? 0 : fecha.getTime();
}

export function clasificarPersona(declaraciones: DeclaracionClasificable[]): ClasificacionOrganizacional {
  if (declaraciones.length === 0) {
    return {
      codigo: null,
      confianza: 0,
      motivo: 'La persona no tiene declaraciones para clasificar',
      cargoDetectado: null,
    };
  }

  const ordenadas = [...declaraciones].sort((a, b) => fechaOrden(b) - fechaOrden(a));
  const evaluadas = ordenadas
    .map((declaracion, indice) => ({ declaracion, indice, evidencia: evidenciaDeclaracion(declaracion) }))
    .filter(
      (item): item is { declaracion: DeclaracionClasificable; indice: number; evidencia: Evidencia } =>
        item.evidencia !== null,
    );

  if (evaluadas.length === 0) {
    return {
      codigo: null,
      confianza: 0,
      motivo: 'Proceso, subproceso y cargo sin una unidad organizacional reconocida',
      cargoDetectado: ordenadas[0]?.cargoDeclarante?.trim() || null,
    };
  }

  const maxima = Math.max(...evaluadas.map((item) => item.evidencia.confianza));
  const mejores = evaluadas.filter((item) => item.evidencia.confianza === maxima);
  const codigos = Array.from(new Set(mejores.map((item) => item.evidencia.codigo)));
  const cargoDetectado =
    mejores[0]?.declaracion.cargoDeclarante?.trim() ||
    ordenadas[0]?.cargoDeclarante?.trim() ||
    null;

  if (codigos.length > 1) {
    const areas = codigos.filter((codigo) => UNIDADES_POR_CODIGO.get(codigo)?.tipo === 'AREA');
    const gerencias = new Set(
      codigos.map((codigo) => {
        const unidad = UNIDADES_POR_CODIGO.get(codigo);
        let actual = unidad;
        while (actual?.padreCodigo) {
          actual = UNIDADES_POR_CODIGO.get(actual.padreCodigo);
        }
        return actual?.codigo ?? codigo;
      }),
    );
    if (gerencias.size === 1 && areas.length <= 1) {
      const codigo = areas[0] ?? [...gerencias][0];
      return {
        codigo,
        confianza: Math.min(99, maxima + 5),
        motivo: `Declaraciones de la misma gerencia; se usa la unidad más específica disponible`,
        cargoDetectado,
      };
    }
    return {
      codigo: null,
      confianza: Math.max(0, maxima - 20),
      motivo: `Declaraciones con areas distintas (${codigos.join(', ')}); requiere clasificación manual`,
      cargoDetectado,
    };
  }

  if (maxima < 50) {
    return {
      codigo: null,
      confianza: maxima,
      motivo: 'Evidencia insuficiente; requiere clasificación manual',
      cargoDetectado,
    };
  }

  const codigo = codigos[0];
  const repetidas = evaluadas.filter((item) => item.evidencia.codigo === codigo).length;
  return {
    codigo,
    confianza: Math.min(99, maxima + (repetidas > 1 ? 5 : 0)),
    motivo: mejores[0].evidencia.motivo,
    cargoDetectado,
  };
}
