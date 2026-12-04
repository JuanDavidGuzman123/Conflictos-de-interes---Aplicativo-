import ExcelJS from 'exceljs';
import {
  computeHashContenido,
  normalizeCedula,
  normalizeFecha,
  normalizeTexto,
  type EstadoDeclaracion,
  type HojaOrigen,
  type TipoRevision,
} from '@conflictos/shared';

export interface RevisionDetectada {
  tipo: TipoRevision;
  motivo: string;
  hojaOrigen: HojaOrigen;
  filaOrigen: number;
  cedulaDetectada: string | null;
  codigoDetectado: string | null;
  datosCrudos: Record<string, unknown>;
  datosNormalizados: Record<string, unknown>;
}

export interface FilaLeida {
  hojaOrigen: HojaOrigen;
  filaOrigen: number;
  codigo: string | null;
  claveNatural: string;
  ocurrencia: number;
  hashContenido: string;
  varianteLayout: string;
  estadoDeclaracion: EstadoDeclaracion;
  cedulaCruda: string | null;
  cedulaNormalizada: string | null;
  nombreDeclarante: string | null;
  nombreCanonical: string | null;
  cargoActual: string | null;
  estadoOrigen: string | null;
  datosCrudos: Record<string, unknown>;
  datosDeclaracion: Record<string, unknown>;
}

export interface ResultadoLectura {
  filas: FilaLeida[];
  revisiones: RevisionDetectada[];
  hojasLeidas: string[];
  filasLeidas: number;
}

interface MapaColumnas {
  numeroCarpeta: number;
  cedulaDeclarante: number;
  nombreDeclarante: number;
  cargoDeclarante: number;
  proceso: number;
  subproceso: number | null;
  fechaDeclaracion: number;
  anio: number;
  relacionoConflicto: number;
  nombreDeclarado: number;
  cargoDeclarado: number;
  tipoConflicto: number;
  impedimento: number;
  estadoOrigen: number | null;
}

interface CandidatoLayout {
  variante: string;
  mapa: MapaColumnas;
}

const HOJAS: Array<{ nombre: string; origen: HojaOrigen; filaInicio: number }> = [
  { nombre: 'ADM Activos', origen: 'ADM_ACTIVOS', filaInicio: 5 },
  { nombre: 'ADM Retirados', origen: 'ADM_RETIRADOS', filaInicio: 5 },
  {
    nombre: 'Relación Pasantes, Practicantes',
    origen: 'PASANTES_PRACTICANTES',
    filaInicio: 5,
  },
  { nombre: 'F. de Venta nómina', origen: 'F_VENTA_NOMINA', filaInicio: 5 },
  { nombre: 'F.V Retirados', origen: 'F_VENTA_RETIRADOS', filaInicio: 5 },
  { nombre: 'Otros terceros', origen: 'OTROS_TERCEROS', filaInicio: 5 },
  { nombre: '1. Identificación', origen: 'IDENTIFICACION', filaInicio: 4 },
];

const MAPA_NORMAL_CON_SUBPROCESO: MapaColumnas = {
  numeroCarpeta: 1,
  cedulaDeclarante: 2,
  nombreDeclarante: 3,
  cargoDeclarante: 4,
  proceso: 5,
  subproceso: 6,
  fechaDeclaracion: 7,
  anio: 8,
  relacionoConflicto: 9,
  nombreDeclarado: 10,
  cargoDeclarado: 11,
  tipoConflicto: 12,
  impedimento: 13,
  estadoOrigen: null,
};

const MAPA_NORMAL_F_VENTA: MapaColumnas = {
  numeroCarpeta: 1,
  cedulaDeclarante: 2,
  nombreDeclarante: 3,
  cargoDeclarante: 4,
  proceso: 5,
  subproceso: 6,
  fechaDeclaracion: 8,
  anio: 9,
  relacionoConflicto: 10,
  nombreDeclarado: 11,
  cargoDeclarado: 12,
  tipoConflicto: 13,
  impedimento: 14,
  estadoOrigen: null,
};

const MAPA_NORMAL_SIN_SUBPROCESO: MapaColumnas = {
  numeroCarpeta: 1,
  cedulaDeclarante: 2,
  nombreDeclarante: 3,
  cargoDeclarante: 4,
  proceso: 5,
  subproceso: null,
  fechaDeclaracion: 6,
  anio: 7,
  relacionoConflicto: 8,
  nombreDeclarado: 9,
  cargoDeclarado: 10,
  tipoConflicto: 11,
  impedimento: 12,
  estadoOrigen: null,
};

const MAPA_ADM_RETIRADOS_SHIFT_1: MapaColumnas = {
  numeroCarpeta: 1,
  cedulaDeclarante: 2,
  nombreDeclarante: 3,
  cargoDeclarante: 4,
  proceso: 5,
  subproceso: 6,
  fechaDeclaracion: 7,
  anio: 8,
  relacionoConflicto: 9,
  nombreDeclarado: 10,
  cargoDeclarado: 11,
  tipoConflicto: 12,
  impedimento: 13,
  estadoOrigen: null,
};

const MAPA_FV_RETIRADOS_SHIFT_1: MapaColumnas = {
  numeroCarpeta: 1,
  cedulaDeclarante: 2,
  nombreDeclarante: 3,
  cargoDeclarante: 4,
  proceso: 6,
  subproceso: null,
  fechaDeclaracion: 7,
  anio: 8,
  relacionoConflicto: 9,
  nombreDeclarado: 10,
  cargoDeclarado: 11,
  tipoConflicto: 12,
  impedimento: 13,
  estadoOrigen: 5,
};

const MAPA_FV_RETIRADOS_SHIFT_2: MapaColumnas = {
  numeroCarpeta: 1,
  cedulaDeclarante: 2,
  nombreDeclarante: 3,
  cargoDeclarante: 4,
  proceso: 5,
  subproceso: 6,
  fechaDeclaracion: 8,
  anio: 9,
  relacionoConflicto: 10,
  nombreDeclarado: 11,
  cargoDeclarado: 12,
  tipoConflicto: 13,
  impedimento: 14,
  estadoOrigen: null,
};

const CANDIDATOS: Record<HojaOrigen, CandidatoLayout[]> = {
  ADM_ACTIVOS: [{ variante: 'NORMAL', mapa: MAPA_NORMAL_CON_SUBPROCESO }],
  ADM_RETIRADOS: [
    { variante: 'NORMAL', mapa: MAPA_NORMAL_SIN_SUBPROCESO },
    { variante: 'SHIFT_PLUS_1', mapa: MAPA_ADM_RETIRADOS_SHIFT_1 },
  ],
  PASANTES_PRACTICANTES: [{ variante: 'NORMAL', mapa: MAPA_NORMAL_SIN_SUBPROCESO }],
  F_VENTA_NOMINA: [{ variante: 'NORMAL', mapa: MAPA_NORMAL_F_VENTA }],
  F_VENTA_RETIRADOS: [
    { variante: 'NORMAL', mapa: MAPA_NORMAL_SIN_SUBPROCESO },
    { variante: 'SHIFT_PLUS_1_ESTADO', mapa: MAPA_FV_RETIRADOS_SHIFT_1 },
    { variante: 'SHIFT_PLUS_2', mapa: MAPA_FV_RETIRADOS_SHIFT_2 },
  ],
  OTROS_TERCEROS: [{ variante: 'NORMAL', mapa: MAPA_NORMAL_SIN_SUBPROCESO }],
  IDENTIFICACION: [],
};

function valorCelda(row: ExcelJS.Row, columna: number): unknown {
  const valor = row.getCell(columna).value;
  if (valor === null || valor === undefined) return null;
  if (valor instanceof Date) return valor.toISOString();
  if (typeof valor === 'object') {
    const objeto = valor as unknown as Record<string, unknown>;
    if ('result' in objeto) return valorCeldaDesdeResultado(objeto.result);
    if ('richText' in objeto && Array.isArray(objeto.richText)) {
      return objeto.richText
        .map((parte) => (parte as { text?: unknown }).text)
        .filter((texto) => typeof texto === 'string')
        .join('');
    }
    if ('text' in objeto) return String(objeto.text);
    return JSON.parse(JSON.stringify(valor)) as unknown;
  }
  return valor;
}

function valorCeldaDesdeResultado(resultado: unknown): unknown {
  if (resultado === null || resultado === undefined) return null;
  if (resultado instanceof Date) return resultado.toISOString();
  if (typeof resultado === 'object') return JSON.parse(JSON.stringify(resultado)) as unknown;
  return resultado;
}

function letraColumna(columna: number): string {
  let resultado = '';
  let restante = columna;
  while (restante > 0) {
    restante -= 1;
    resultado = String.fromCharCode(65 + (restante % 26)) + resultado;
    restante = Math.floor(restante / 26);
  }
  return resultado;
}

function datosCrudosFila(row: ExcelJS.Row, maximo: number): Record<string, unknown> {
  const datos: Record<string, unknown> = {};
  for (let columna = 1; columna <= maximo; columna += 1) {
    const valor = valorCelda(row, columna);
    if (valor !== null && valor !== '') datos[letraColumna(columna)] = valor;
  }
  return datos;
}

function fechaDesdeValor(valor: unknown): Date | null {
  if (typeof valor === 'number' && valor > 20000 && valor < 80000) {
    const fecha = new Date(Date.UTC(1899, 11, 30) + Math.floor(valor) * 86400000);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }
  return normalizeFecha(valor);
}

function fechaIso(fecha: Date | null): string | null {
  if (!fecha) return null;
  return [
    fecha.getFullYear().toString().padStart(4, '0'),
    (fecha.getMonth() + 1).toString().padStart(2, '0'),
    fecha.getDate().toString().padStart(2, '0'),
  ].join('-');
}

function anioDesdeValor(valor: unknown): number | null {
  if (valor === null || valor === undefined || valor === '') return null;
  const numero = Number(String(valor).trim());
  if (!Number.isFinite(numero)) return null;
  const anio = Math.trunc(numero);
  return anio >= 1900 && anio <= 2100 ? anio : null;
}

function relacionDesdeValor(valor: unknown): 'SI' | 'NO' | null {
  if (valor instanceof Date || typeof valor === 'number') return null;
  const texto = normalizeTexto(valor)?.toUpperCase();
  if (texto === 'SI' || texto === 'SÍ') return 'SI';
  if (texto === 'NO') return 'NO';
  return null;
}

function esValorFormula(valor: unknown): boolean {
  if (typeof valor !== 'string') return false;
  return valor.startsWith('=') || valor.includes('#REF!') || valor.includes('#N/A');
}

function detectarLayout(row: ExcelJS.Row, candidatos: CandidatoLayout[]): CandidatoLayout | null {
  let mejor: CandidatoLayout | null = null;
  let mejorPuntaje = -1;

  for (const candidato of candidatos) {
    const fecha = fechaDesdeValor(valorCelda(row, candidato.mapa.fechaDeclaracion));
    const anio = anioDesdeValor(valorCelda(row, candidato.mapa.anio));
    const cedula = normalizeCedula(valorCelda(row, candidato.mapa.cedulaDeclarante));
    const relacion = relacionDesdeValor(valorCelda(row, candidato.mapa.relacionoConflicto));
    let puntaje = 0;
    if (fecha) puntaje += 3;
    if (anio) puntaje += 2;
    if (cedula) puntaje += 2;
    if (relacion) puntaje += 1;
    if (fecha && anio && fecha.getFullYear() === anio) puntaje += 2;
    if (puntaje > mejorPuntaje) {
      mejor = candidato;
      mejorPuntaje = puntaje;
    }
  }

  return mejorPuntaje > 0 ? mejor : null;
}

function crearRevision(
  tipo: TipoRevision,
  motivo: string,
  hojaOrigen: HojaOrigen,
  filaOrigen: number,
  cedula: string | null,
  codigo: string | null,
  datosCrudos: Record<string, unknown>,
  datosNormalizados: Record<string, unknown>,
): RevisionDetectada {
  return {
    tipo,
    motivo,
    hojaOrigen,
    filaOrigen,
    cedulaDetectada: cedula,
    codigoDetectado: codigo,
    datosCrudos,
    datosNormalizados,
  };
}

function revisionesCedula(
  cedulaCruda: unknown,
  cedulaNormalizada: string | null,
  hojaOrigen: HojaOrigen,
  filaOrigen: number,
  datosCrudos: Record<string, unknown>,
  datosNormalizados: Record<string, unknown>,
): RevisionDetectada | null {
  if (cedulaNormalizada === null) return null;
  const texto = String(cedulaCruda ?? '');
  const longitudValida = cedulaNormalizada.length >= 6 && cedulaNormalizada.length <= 10;
  const soloDigitos = /^\d+$/.test(texto.trim());
  if (longitudValida && soloDigitos) return null;
  return crearRevision(
    'CEDULA_ANOMALA',
    `Cédula con formato anómalo: ${texto || 'vacía'}`,
    hojaOrigen,
    filaOrigen,
    cedulaNormalizada,
    null,
    datosCrudos,
    datosNormalizados,
  );
}

function procesarFilaComun(
  hojaOrigen: HojaOrigen,
  row: ExcelJS.Row,
): { fila: FilaLeida | null; revisiones: RevisionDetectada[] } {
  const revisiones: RevisionDetectada[] = [];
  const candidatos = CANDIDATOS[hojaOrigen];
  const candidato = detectarLayout(row, candidatos);

  if (!candidato) {
    const datosCrudos = datosCrudosFila(row, 14);
    return {
      fila: null,
      revisiones: [
        crearRevision(
          'DESPLAZAMIENTO_NO_RECUPERABLE',
          'No fue posible determinar la variante de layout de la fila',
          hojaOrigen,
          row.number,
          null,
          null,
          datosCrudos,
          {},
        ),
      ],
    };
  }

  const mapa = candidato.mapa;
  const datosCrudos = datosCrudosFila(row, 14);
  const cedulaCrudo = valorCelda(row, mapa.cedulaDeclarante);
  const cedulaNormalizada = normalizeCedula(cedulaCrudo);
  const fecha = fechaDesdeValor(valorCelda(row, mapa.fechaDeclaracion));
  const anio = anioDesdeValor(valorCelda(row, mapa.anio));
  const nombreDeclarante = normalizeTexto(valorCelda(row, mapa.nombreDeclarante));
  const cargoDeclarante = normalizeTexto(valorCelda(row, mapa.cargoDeclarante));
  const proceso = normalizeTexto(valorCelda(row, mapa.proceso));
  const subproceso = mapa.subproceso ? normalizeTexto(valorCelda(row, mapa.subproceso)) : null;
  const relacionoConflicto = relacionDesdeValor(valorCelda(row, mapa.relacionoConflicto));
  const nombreDeclarado = normalizeTexto(valorCelda(row, mapa.nombreDeclarado));
  const cargoDeclarado = normalizeTexto(valorCelda(row, mapa.cargoDeclarado));
  const tipoConflicto = normalizeTexto(valorCelda(row, mapa.tipoConflicto));
  const impedimento = normalizeTexto(valorCelda(row, mapa.impedimento));
  const estadoOrigen = mapa.estadoOrigen
    ? normalizeTexto(valorCelda(row, mapa.estadoOrigen))
    : null;
  const numeroCarpeta = normalizeTexto(valorCelda(row, mapa.numeroCarpeta));
  const fechaIsoValor = fechaIso(fecha);
  const anioCalculado = fecha ? fecha.getFullYear() : null;
  const datosDeclaracion: Record<string, unknown> = {
    numeroCarpeta,
    cedulaDeclarante: cedulaNormalizada,
    nombreDeclarante,
    cargoDeclarante,
    proceso,
    subproceso,
    fechaDeclaracion: fechaIsoValor,
    anioDeclarado: anio ?? anioCalculado,
    relacionoConflicto,
    nombreDeclarado,
    cargoDeclarado,
    tipoConflicto,
    impedimento,
    estadoOrigen,
    varianteLayout: candidato.variante,
  };

  const tieneCamposBasicos = cedulaNormalizada !== null && nombreDeclarante !== null && fecha !== null;
  const estadoDeclaracion: EstadoDeclaracion = tieneCamposBasicos ? 'VALIDA' : 'PENDIENTE_REVISION';

  const claveNatural = [
    cedulaNormalizada ?? 'SIN_CEDULA',
    fechaIsoValor ?? 'SIN_FECHA',
    nombreDeclarado?.toUpperCase() ?? 'SIN_DECLARADO',
    proceso?.toUpperCase() ?? 'SIN_PROCESO',
  ].join('|');

  const revisCedula = revisionesCedula(
    cedulaCrudo,
    cedulaNormalizada,
    hojaOrigen,
    row.number,
    datosCrudos,
    datosDeclaracion,
  );
  if (revisCedula) revisiones.push(revisCedula);

  if (!tieneCamposBasicos) {
    revisiones.push(
      crearRevision(
        'CAMPOS_INCOMPLETOS',
        'Falta cédula, nombre o fecha válida',
        hojaOrigen,
        row.number,
        cedulaNormalizada,
        null,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  if (valorCelda(row, mapa.fechaDeclaracion) !== null && !fecha) {
    revisiones.push(
      crearRevision(
        'FECHA_INVALIDA',
        'La fecha de declaración no pudo normalizarse',
        hojaOrigen,
        row.number,
        cedulaNormalizada,
        null,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  if (anio !== null && anioCalculado !== null && anio !== anioCalculado) {
    revisiones.push(
      crearRevision(
        'ANIO_INCONSISTENTE',
        `Año ${anio} distinto al año de la fecha ${anioCalculado}`,
        hojaOrigen,
        row.number,
        cedulaNormalizada,
        null,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  if (Object.values(datosCrudos).some(esValorFormula)) {
    revisiones.push(
      crearRevision(
        'FORMULA_EXTERNA',
        'La fila contiene fórmulas externas o errores de referencia',
        hojaOrigen,
        row.number,
        cedulaNormalizada,
        null,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  if (relacionoConflicto === 'SI' && !nombreDeclarado) {
    revisiones.push(
      crearRevision(
        'DECLARACION_SIN_DECLARADO',
        'RELACIONÓ = SI sin nombre de declarado',
        hojaOrigen,
        row.number,
        cedulaNormalizada,
        null,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  if (relacionoConflicto === 'NO' && nombreDeclarado) {
    revisiones.push(
      crearRevision(
        'DECLARADO_SIN_CONFLICTO',
        'RELACIONÓ = NO con nombre de declarado',
        hojaOrigen,
        row.number,
        cedulaNormalizada,
        null,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  const fila: FilaLeida = {
    hojaOrigen,
    filaOrigen: row.number,
    codigo: numeroCarpeta,
    claveNatural,
    ocurrencia: 1,
    hashContenido: computeHashContenido(datosDeclaracion),
    varianteLayout: candidato.variante,
    estadoDeclaracion,
    cedulaCruda: cedulaNormalizada ? String(cedulaCrudo ?? '') : normalizeTexto(cedulaCrudo),
    cedulaNormalizada,
    nombreDeclarante,
    nombreCanonical: nombreDeclarante ? nombreDeclarante.toUpperCase() : null,
    cargoActual: cargoDeclarante,
    estadoOrigen,
    datosCrudos,
    datosDeclaracion,
  };

  return { fila, revisiones };
}

function procesarFilaIdentificacion(row: ExcelJS.Row): {
  fila: FilaLeida | null;
  revisiones: RevisionDetectada[];
} {
  const revisiones: RevisionDetectada[] = [];
  const datosCrudos = datosCrudosFila(row, 19);
  const codigo = normalizeTexto(valorCelda(row, 1));
  const fechaCruda = valorCelda(row, 2);
  const fecha = fechaDesdeValor(fechaCruda);
  const cedulaCrudo = valorCelda(row, 3);
  const cedulaNormalizada = normalizeCedula(cedulaCrudo);
  const sitioVenta = normalizeTexto(valorCelda(row, 4));
  const nombreDeclarante = normalizeTexto(valorCelda(row, 5));
  const cargoDeclarante = normalizeTexto(valorCelda(row, 6));
  const proceso = normalizeTexto(valorCelda(row, 7));
  const relacion =
    relacionDesdeValor(valorCelda(row, 8)) ??
    (relacionDesdeValor(valorCelda(row, 9)) === 'NO' ? 'NO' : null);
  const cedulaDeclaradoCruda = valorCelda(row, 11);
  const cedulaDeclarado = normalizeCedula(cedulaDeclaradoCruda);
  const sitioVentaDeclarado = normalizeTexto(valorCelda(row, 12));
  const nombreDeclarado = normalizeTexto(valorCelda(row, 13));
  const procesoDeclarado = normalizeTexto(valorCelda(row, 14));
  const cargoDeclarado = normalizeTexto(valorCelda(row, 15));
  const municipio = normalizeTexto(valorCelda(row, 16));
  const existeConflicto = normalizeTexto(valorCelda(row, 17));
  const medicion = normalizeTexto(valorCelda(row, 19));
  const fechaIsoValor = fechaIso(fecha);
  const estadoDeclaracion: EstadoDeclaracion =
    relacion === null && fecha === null && cedulaDeclarado === null
      ? 'PENDIENTE_REVISION'
      : 'VALIDA';

  const datosDeclaracion: Record<string, unknown> = {
    codigo,
    sitioVenta,
    nombreDeclarante,
    cargoDeclarante,
    proceso,
    relacionoConflicto: relacion,
    cedulaDeclarado,
    sitioVentaDeclarado,
    nombreDeclarado,
    procesoDeclarado,
    cargoDeclarado,
    municipio,
    existeConflicto,
    medicion,
    fechaDeclaracion: fechaIsoValor,
    anioDeclarado: fecha ? fecha.getFullYear() : null,
    varianteLayout: 'NORMAL',
  };

  const claveNatural = codigo ?? `IDENTIFICACION|SIN_CODIGO|${row.number}`;

  if (estadoDeclaracion === 'PENDIENTE_REVISION') {
    revisiones.push(
      crearRevision(
        'CAMPOS_INCOMPLETOS',
        'Registro incompleto de 1. Identificación sin marcador, fecha ni declarado',
        'IDENTIFICACION',
        row.number,
        cedulaNormalizada,
        codigo,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  if (typeof fechaCruda === 'string' && fechaCruda.trim() === '2020-01-12') {
    revisiones.push(
      crearRevision(
        'FECHA_AMBIGUA',
        'Fecha 2020-01-12 potencialmente interpretada desde 01/12/2020',
        'IDENTIFICACION',
        row.number,
        cedulaNormalizada,
        codigo,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  const revisCedula = revisionesCedula(
    cedulaCrudo,
    cedulaNormalizada,
    'IDENTIFICACION',
    row.number,
    datosCrudos,
    datosDeclaracion,
  );
  if (revisCedula) revisiones.push(revisCedula);

  if (Object.values(datosCrudos).some(esValorFormula)) {
    revisiones.push(
      crearRevision(
        'FORMULA_EXTERNA',
        'La fila contiene fórmulas externas o errores de referencia',
        'IDENTIFICACION',
        row.number,
        cedulaNormalizada,
        codigo,
        datosCrudos,
        datosDeclaracion,
      ),
    );
  }

  const fila: FilaLeida = {
    hojaOrigen: 'IDENTIFICACION',
    filaOrigen: row.number,
    codigo,
    claveNatural,
    ocurrencia: 1,
    hashContenido: computeHashContenido(datosDeclaracion),
    varianteLayout: 'NORMAL',
    estadoDeclaracion,
    cedulaCruda: cedulaNormalizada ? String(cedulaCrudo ?? '') : normalizeTexto(cedulaCrudo),
    cedulaNormalizada,
    nombreDeclarante,
    nombreCanonical: nombreDeclarante ? nombreDeclarante.toUpperCase() : `PENDIENTE_${codigo ?? row.number}`,
    cargoActual: cargoDeclarante,
    estadoOrigen: relacion,
    datosCrudos,
    datosDeclaracion,
  };

  return { fila, revisiones };
}

function asignarOcurrencias(filas: FilaLeida[], revisiones: RevisionDetectada[]): void {
  const contadores = new Map<string, number>();
  for (const fila of filas) {
    const clave = `${fila.hojaOrigen}|${fila.claveNatural}`;
    const ocurrencia = (contadores.get(clave) ?? 0) + 1;
    contadores.set(clave, ocurrencia);
    fila.ocurrencia = ocurrencia;
    if (ocurrencia > 1) {
      revisiones.push(
        crearRevision(
          'DUPLICADO',
          `Duplicado exacto normalizado, ocurrencia ${ocurrencia}`,
          fila.hojaOrigen,
          fila.filaOrigen,
          fila.cedulaNormalizada,
          fila.codigo,
          fila.datosCrudos,
          fila.datosDeclaracion,
        ),
      );
    }
  }
}

function detectarCruces(filas: FilaLeida[], revisiones: RevisionDetectada[]): void {
  const grupos = new Map<string, FilaLeida[]>();
  for (const fila of filas) {
    const fecha = fila.datosDeclaracion.fechaDeclaracion;
    if (!fila.cedulaNormalizada || typeof fecha !== 'string') continue;
    const clave = `${fila.cedulaNormalizada}|${fecha}`;
    const grupo = grupos.get(clave) ?? [];
    grupo.push(fila);
    grupos.set(clave, grupo);
  }

  for (const grupo of grupos.values()) {
    const hojas = new Set(grupo.map((fila) => fila.hojaOrigen));
    if (hojas.size < 2) continue;
    const incluyeHistorica = hojas.has('IDENTIFICACION');
    const listadoHojas = Array.from(hojas).join(', ');
    const tipo: RevisionDetectada['tipo'] = incluyeHistorica
      ? 'REGISTRO_HISTORICO'
      : 'MOVIMIENTO_ENTRE_HOJAS';
    const motivo = incluyeHistorica
      ? `Declaración también registrada en la hoja histórica 1. Identificación (${listadoHojas})`
      : `Traslado de la misma declaración entre hojas (${listadoHojas})`;
    for (const fila of grupo) {
      revisiones.push(
        crearRevision(
          tipo,
          motivo,
          fila.hojaOrigen,
          fila.filaOrigen,
          fila.cedulaNormalizada,
          fila.codigo,
          fila.datosCrudos,
          fila.datosDeclaracion,
        ),
      );
    }
  }
}

function detectarActivosRetirados(filas: FilaLeida[], revisiones: RevisionDetectada[]): void {
  const cedulas = new Map<string, Set<HojaOrigen>>();
  for (const fila of filas) {
    if (!fila.cedulaNormalizada) continue;
    const origen = fila.hojaOrigen === 'F_VENTA_RETIRADOS' ? 'ADM_RETIRADOS' : fila.hojaOrigen;
    const conjunto = cedulas.get(fila.cedulaNormalizada) ?? new Set<HojaOrigen>();
    conjunto.add(origen);
    cedulas.set(fila.cedulaNormalizada, conjunto);
  }

  for (const fila of filas) {
    if (!fila.cedulaNormalizada) continue;
    const conjunto = cedulas.get(fila.cedulaNormalizada);
    if (!conjunto?.has('ADM_ACTIVOS') || !conjunto.has('ADM_RETIRADOS')) continue;
    if (fila.hojaOrigen !== 'ADM_ACTIVOS' && fila.hojaOrigen !== 'ADM_RETIRADOS') continue;
    revisiones.push(
      crearRevision(
        'ACTIVO_Y_RETIRADO',
        'La cédula aparece en activos y retirados',
        fila.hojaOrigen,
        fila.filaOrigen,
        fila.cedulaNormalizada,
        fila.codigo,
        fila.datosCrudos,
        fila.datosDeclaracion,
      ),
    );
  }
}

export async function leerExcel(origen: string | Buffer): Promise<ResultadoLectura> {
  const libro = new ExcelJS.Workbook();
  if (Buffer.isBuffer(origen)) {
    await libro.xlsx.load(origen as unknown as Parameters<typeof libro.xlsx.load>[0]);
  }
  else await libro.xlsx.readFile(origen);

  const filas: FilaLeida[] = [];
  const revisiones: RevisionDetectada[] = [];
  const hojasLeidas: string[] = [];

  for (const config of HOJAS) {
    const hoja = libro.getWorksheet(config.nombre);
    if (!hoja) {
      revisiones.push(
        crearRevision(
          'OTRO',
          `Falta la hoja obligatoria ${config.nombre}`,
          config.origen,
          0,
          null,
          null,
          {},
          {},
        ),
      );
      continue;
    }

    hojasLeidas.push(config.nombre);
    hoja.eachRow({ includeEmpty: false }, (row) => {
      if (row.number < config.filaInicio) return;
      const resultado =
        config.origen === 'IDENTIFICACION'
          ? procesarFilaIdentificacion(row)
          : procesarFilaComun(config.origen, row);
      if (resultado.fila) filas.push(resultado.fila);
      revisiones.push(...resultado.revisiones);
    });
  }

  asignarOcurrencias(filas, revisiones);
  detectarCruces(filas, revisiones);
  detectarActivosRetirados(filas, revisiones);

  return { filas, revisiones, hojasLeidas, filasLeidas: filas.length };
}
