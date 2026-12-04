import { Injectable, NotFoundException } from '@nestjs/common';
import type { Declaracion, Persona } from '@prisma/client';
import ExcelJS from 'exceljs';
import PDFDocument from 'pdfkit';
import { PrismaService } from '../prisma/prisma.service';

function fecha(valor: Date | null | undefined): string {
  if (!valor) return '';
  return new Intl.DateTimeFormat('es-CO', { dateStyle: 'medium' }).format(valor);
}

function texto(valor: string | null | undefined): string {
  return valor?.trim() || '—';
}

function nombreArchivo(base: string, extension: string): string {
  const limpio = base
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return `${limpio || 'persona'}.${extension}`;
}

const EXCEL_COLORES = {
  verde: 'FF065F46',
  verdeOscuro: 'FF064E3B',
  verdeSuave: 'FFECFDF5',
  verdeBorde: 'FFA7F3D0',
  texto: 'FF1C1917',
  secundario: 'FF57534E',
  muted: 'FF78716C',
  borde: 'FFE7E5E4',
  fondo: 'FFFAFAF9',
  blanco: 'FFFFFFFF',
  ambar: 'FFB45309',
  ambarSuave: 'FFFFFBEB',
  rojo: 'FFB91C1C',
  rojoSuave: 'FFFEF2F2',
  celeste: 'FF0E7490',
  celesteSuave: 'FFECFEFF',
} as const;

type OpcionesHoja = { horizontal?: boolean };

function bordeCelda(celda: ExcelJS.Cell, color: string = EXCEL_COLORES.borde): void {
  celda.border = {
    top: { style: 'thin', color: { argb: color } },
    left: { style: 'thin', color: { argb: color } },
    bottom: { style: 'thin', color: { argb: color } },
    right: { style: 'thin', color: { argb: color } },
  };
}

function configurarHoja(hoja: ExcelJS.Worksheet, horizontal = false): void {
  hoja.properties.tabColor = { argb: EXCEL_COLORES.verde };
  hoja.properties.defaultRowHeight = 22;
  hoja.pageSetup = {
    paperSize: 9,
    orientation: horizontal ? 'landscape' : 'portrait',
    fitToPage: true,
    fitToWidth: 1,
    fitToHeight: 0,
    margins: {
      left: 0.35,
      right: 0.35,
      top: 0.5,
      bottom: 0.5,
      header: 0.2,
      footer: 0.2,
    },
  };
  hoja.headerFooter = {
    oddFooter:
      '&LFR-SG-93 · Conflictos de interés&CPágina &P de &N&RDocumento generado automáticamente',
  };
}

function prepararHoja(hoja: ExcelJS.Worksheet, opciones: OpcionesHoja = {}): void {
  const fila = hoja.getRow(1);
  fila.height = 32;
  fila.font = {
    name: 'Calibri',
    size: 9.5,
    bold: true,
    color: { argb: EXCEL_COLORES.blanco },
  };
  fila.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXCEL_COLORES.verde },
  };
  fila.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
  fila.eachCell((celda) => bordeCelda(celda, EXCEL_COLORES.verdeOscuro));
  hoja.views = [{ state: 'frozen', ySplit: 1 }];
  hoja.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: Math.max(1, hoja.columnCount) },
  };
  configurarHoja(hoja, opciones.horizontal);
  hoja.pageSetup.printTitlesRow = '1:1';
}

function pintarEstado(fila: ExcelJS.Row, clave: string): void {
  const celda = fila.getCell(clave);
  const pendiente = String(celda.value).toUpperCase().includes('PENDIENTE');
  celda.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: pendiente ? EXCEL_COLORES.ambarSuave : EXCEL_COLORES.verdeSuave },
  };
  celda.font = {
    name: 'Calibri',
    size: 9,
    bold: true,
    color: { argb: pendiente ? EXCEL_COLORES.ambar : EXCEL_COLORES.verde },
  };
  celda.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
}

function estilizarFilas(hoja: ExcelJS.Worksheet, claveEstado?: string): void {
  hoja.eachRow((fila, numero) => {
    if (numero === 1) return;
    fila.height = 26;
    fila.eachCell({ includeEmpty: true }, (celda) => {
      bordeCelda(celda);
      celda.font = {
        name: 'Calibri',
        size: 9,
        color: { argb: EXCEL_COLORES.texto },
      };
      celda.alignment = { vertical: 'middle', wrapText: true };
      if (numero % 2 === 0) {
        celda.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: EXCEL_COLORES.fondo },
        };
      }
    });
    if (claveEstado) pintarEstado(fila, claveEstado);
  });
}

function filaSeccion(hoja: ExcelJS.Worksheet, fila: number, titulo: string): number {
  hoja.mergeCells(`A${fila}:B${fila}`);
  const celda = hoja.getCell(`A${fila}`);
  celda.value = titulo;
  celda.font = {
    name: 'Calibri',
    size: 10,
    bold: true,
    color: { argb: EXCEL_COLORES.verde },
  };
  celda.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXCEL_COLORES.verdeSuave },
  };
  celda.alignment = { vertical: 'middle', indent: 1 };
  bordeCelda(celda, EXCEL_COLORES.verdeBorde);
  hoja.getRow(fila).height = 24;
  return fila + 1;
}

function datoPerfil(
  hoja: ExcelJS.Worksheet,
  fila: number,
  etiqueta: string,
  valor: string,
): number {
  const celdaEtiqueta = hoja.getCell(`A${fila}`);
  const celdaValor = hoja.getCell(`B${fila}`);
  celdaEtiqueta.value = etiqueta;
  celdaValor.value = valor;
  celdaEtiqueta.font = {
    name: 'Calibri',
    size: 9,
    bold: true,
    color: { argb: EXCEL_COLORES.secundario },
  };
  celdaEtiqueta.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXCEL_COLORES.fondo },
  };
  celdaEtiqueta.alignment = { vertical: 'middle', indent: 1, wrapText: true };
  celdaValor.font = {
    name: 'Calibri',
    size: 10,
    color: { argb: EXCEL_COLORES.texto },
  };
  celdaValor.alignment = { vertical: 'middle', indent: 1, wrapText: true };
  bordeCelda(celdaEtiqueta);
  bordeCelda(celdaValor);
  hoja.getRow(fila).height = 26;
  return fila + 1;
}

type PersonaPdf = Persona & { declaraciones: Declaracion[] };
type CampoPdf = [etiqueta: string, valor: string];

const DOCUMENTO_MARGEN = 40;
const DOCUMENTO_PIE = 58;

const COLORES = {
  verde: '#065f46',
  verdeSuave: '#ecfdf5',
  verdeBorde: '#a7f3d0',
  texto: '#1c1917',
  secundario: '#57534e',
  muted: '#78716c',
  borde: '#e7e5e4',
  fondo: '#fafaf9',
  blanco: '#ffffff',
  ambar: '#b45309',
  ambarSuave: '#fffbeb',
} as const;

function anchoContenido(documento: PDFKit.PDFDocument): number {
  return documento.page.width - DOCUMENTO_MARGEN * 2;
}

function limiteInferior(documento: PDFKit.PDFDocument): number {
  return documento.page.height - DOCUMENTO_PIE;
}

function nuevaPagina(documento: PDFKit.PDFDocument, persona: PersonaPdf): void {
  documento.addPage();
  documento.rect(0, 0, documento.page.width, 5).fill(COLORES.verde);
  documento
    .font('Helvetica-Bold')
    .fontSize(8)
    .fillColor(COLORES.verde)
    .text('PERFIL DE LA PERSONA', DOCUMENTO_MARGEN, 24, { characterSpacing: 0.8 });
  documento
    .font('Helvetica')
    .fontSize(8)
    .fillColor(COLORES.muted)
    .text(texto(persona.nombreCanonical), DOCUMENTO_MARGEN, 36, {
      width: anchoContenido(documento),
      ellipsis: true,
    });
  documento
    .moveTo(DOCUMENTO_MARGEN, 52)
    .lineTo(documento.page.width - DOCUMENTO_MARGEN, 52)
    .lineWidth(0.6)
    .strokeColor(COLORES.borde)
    .stroke();
  documento.y = 66;
}

function asegurarEspacio(
  documento: PDFKit.PDFDocument,
  persona: PersonaPdf,
  alto: number,
): void {
  if (documento.y + alto > limiteInferior(documento)) nuevaPagina(documento, persona);
}

function tituloSeccion(
  documento: PDFKit.PDFDocument,
  persona: PersonaPdf,
  titulo: string,
  detalle?: string,
): void {
  asegurarEspacio(documento, persona, 40);
  const y = documento.y;
  const ancho = anchoContenido(documento);
  documento.rect(DOCUMENTO_MARGEN, y + 1, 3, 13).fill(COLORES.verde);
  documento
    .font('Helvetica-Bold')
    .fontSize(10.5)
    .fillColor(COLORES.verde)
    .text(titulo, DOCUMENTO_MARGEN + 11, y, { characterSpacing: 0.7 });
  if (detalle) {
    documento
      .font('Helvetica')
      .fontSize(8)
      .fillColor(COLORES.muted)
      .text(detalle, DOCUMENTO_MARGEN, y + 1, { width: ancho, align: 'right' });
  }
  documento
    .moveTo(DOCUMENTO_MARGEN, y + 17)
    .lineTo(DOCUMENTO_MARGEN + ancho, y + 17)
    .lineWidth(0.6)
    .strokeColor(COLORES.borde)
    .stroke();
  documento.y = y + 27;
}

function altoTexto(
  documento: PDFKit.PDFDocument,
  valor: string,
  ancho: number,
  tamano = 8.2,
  fuente = 'Helvetica',
): number {
  documento.font(fuente).fontSize(tamano);
  return documento.heightOfString(valor, { width: ancho, lineGap: 1 });
}

function altoCampo(documento: PDFKit.PDFDocument, valor: string, ancho: number): number {
  return 10 + altoTexto(documento, valor, ancho);
}

function pintarCampo(
  documento: PDFKit.PDFDocument,
  x: number,
  y: number,
  ancho: number,
  etiqueta: string,
  valor: string,
): void {
  documento
    .font('Helvetica-Bold')
    .fontSize(6.6)
    .fillColor(COLORES.muted)
    .text(etiqueta.toUpperCase(), x, y, { width: ancho, characterSpacing: 0.25 });
  documento
    .font('Helvetica')
    .fontSize(8.2)
    .fillColor(COLORES.texto)
    .text(valor, x, y + 10, { width: ancho, lineGap: 1 });
}

function encabezadoPrincipal(documento: PDFKit.PDFDocument, persona: PersonaPdf): void {
  const ancho = anchoContenido(documento);
  documento.rect(0, 0, documento.page.width, 6).fill(COLORES.verde);
  documento
    .font('Helvetica-Bold')
    .fontSize(21)
    .fillColor(COLORES.verde)
    .text('Perfil de la persona', DOCUMENTO_MARGEN, 34);
  documento
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORES.muted)
    .text('Sistema de Conflictos de Interés · FR-SG-93', DOCUMENTO_MARGEN, 62);
  const generado = new Intl.DateTimeFormat('es-CO', {
    dateStyle: 'long',
    timeStyle: 'short',
  }).format(new Date());
  documento
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORES.muted)
    .text(`Generado: ${generado}`, DOCUMENTO_MARGEN, 62, {
      width: ancho,
      align: 'right',
    });
  documento
    .moveTo(DOCUMENTO_MARGEN, 82)
    .lineTo(DOCUMENTO_MARGEN + ancho, 82)
    .lineWidth(0.8)
    .strokeColor(COLORES.borde)
    .stroke();

  const panelY = 97;
  const nombre = texto(persona.nombreCanonical);
  documento.font('Helvetica-Bold').fontSize(18);
  const nombreAlto = documento.heightOfString(nombre, { width: ancho - 32 });
  const panelAlto = Math.max(60, 34 + nombreAlto);
  documento
    .roundedRect(DOCUMENTO_MARGEN, panelY, ancho, panelAlto, 6)
    .fill(COLORES.verdeSuave);
  documento.rect(DOCUMENTO_MARGEN, panelY, 4, panelAlto).fill(COLORES.verde);
  documento
    .font('Helvetica-Bold')
    .fontSize(18)
    .fillColor(COLORES.texto)
    .text(nombre, DOCUMENTO_MARGEN + 16, panelY + 11, { width: ancho - 32 });

  const resumen: string[] = [];
  if (persona.cedulaNormalizada) resumen.push(`Cédula ${persona.cedulaNormalizada}`);
  if (persona.tipoPersona) resumen.push(persona.tipoPersona);
  resumen.push(
    `${persona.categoriaOrigen.length} ${
      persona.categoriaOrigen.length === 1 ? 'categoría' : 'categorías'
    }`,
  );
  documento
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(COLORES.secundario)
    .text(resumen.join(' · '), DOCUMENTO_MARGEN + 16, panelY + 17 + nombreAlto, {
      width: ancho - 32,
      ellipsis: true,
    });
  documento.y = panelY + panelAlto + 14;
}

function tarjetasResumen(documento: PDFKit.PDFDocument, persona: PersonaPdf): void {
  const ancho = anchoContenido(documento);
  const separacion = 8;
  const alto = 52;
  const anchoTarjeta = (ancho - separacion * 3) / 4;
  const y = documento.y;
  const validas = persona.declaraciones.filter(
    (declaracion) => declaracion.estadoDeclaracion === 'VALIDA',
  ).length;
  const pendientes = persona.declaraciones.length - validas;
  const datos: Array<[string, string, string]> = [
    ['DECLARACIONES', String(persona.declaraciones.length), COLORES.verdeBorde],
    ['VÁLIDAS', String(validas), COLORES.verdeBorde],
    ['PENDIENTES', String(pendientes), pendientes > 0 ? COLORES.ambar : COLORES.verdeBorde],
    ['CATEGORÍAS', String(persona.categoriaOrigen.length), COLORES.verdeBorde],
  ];

  datos.forEach(([etiqueta, valor, acento], indice) => {
    const x = DOCUMENTO_MARGEN + indice * (anchoTarjeta + separacion);
    documento
      .roundedRect(x, y, anchoTarjeta, alto, 5)
      .fillAndStroke(COLORES.blanco, COLORES.borde);
    documento.rect(x + 1, y + 1, anchoTarjeta - 2, 2).fill(acento);
    documento
      .font('Helvetica-Bold')
      .fontSize(6.3)
      .fillColor(COLORES.muted)
      .text(etiqueta, x + 9, y + 13, { width: anchoTarjeta - 18, characterSpacing: 0.3 });
    documento
      .font('Helvetica-Bold')
      .fontSize(13)
      .fillColor(acento === COLORES.ambar ? COLORES.ambar : COLORES.texto)
      .text(valor, x + 9, y + 25, {
        width: anchoTarjeta - 18,
        height: 18,
        ellipsis: true,
      });
  });
  documento.y = y + alto + 18;
}

function enPares<T>(valores: T[]): T[][] {
  const filas: T[][] = [];
  for (let indice = 0; indice < valores.length; indice += 2) {
    filas.push(valores.slice(indice, indice + 2));
  }
  return filas;
}

function tablaPerfil(documento: PDFKit.PDFDocument, persona: PersonaPdf): void {
  const ancho = anchoContenido(documento);
  const separacion = 20;
  const relleno = 12;
  const anchoColumna = (ancho - separacion) / 2 - relleno * 2;
  const campos: CampoPdf[] = [
    ['Cédula normalizada', texto(persona.cedulaNormalizada)],
    ['Cédula original', texto(persona.cedulaCruda)],
    ['Nombres detectados', persona.nombres.join(' / ') || '—'],
    ['Cargo actual', texto(persona.cargoActual)],
    ['Tipo de persona', texto(persona.tipoPersona)],
    ['Categorías', persona.categoriaOrigen.join(', ') || '—'],
    ['Estado en origen', texto(persona.estadoOrigen)],
    ['Estado oficial', texto(persona.estadoOficial)],
    ['Vigente en última sync', persona.vistoEnUltimaSync ? 'Sí' : 'No'],
    ['Creado', fecha(persona.createdAt)],
    ['Actualizado', fecha(persona.updatedAt)],
  ];

  enPares(campos).forEach((fila, indice) => {
    const altoIzquierda = fila[0] ? altoCampo(documento, fila[0][1], anchoColumna) : 0;
    const altoDerecha = fila[1] ? altoCampo(documento, fila[1][1], anchoColumna) : 0;
    const altoFila = Math.max(30, Math.max(altoIzquierda, altoDerecha) + 8);
    if (documento.y + altoFila > limiteInferior(documento)) nuevaPagina(documento, persona);
    const y = documento.y;
    if (indice % 2 === 0) {
      documento.rect(DOCUMENTO_MARGEN, y, ancho, altoFila).fill(COLORES.fondo);
    }
    if (fila[0]) {
      pintarCampo(documento, DOCUMENTO_MARGEN + relleno, y + 7, anchoColumna, fila[0][0], fila[0][1]);
    }
    if (fila[1]) {
      pintarCampo(
        documento,
        DOCUMENTO_MARGEN + (ancho - separacion) / 2 + separacion,
        y + 7,
        anchoColumna,
        fila[1][0],
        fila[1][1],
      );
    }
    documento
      .moveTo(DOCUMENTO_MARGEN, y + altoFila)
      .lineTo(DOCUMENTO_MARGEN + ancho, y + altoFila)
      .lineWidth(0.4)
      .strokeColor(COLORES.borde)
      .stroke();
    documento.y = y + altoFila;
  });
}

function camposDeclaracion(declaracion: Declaracion): CampoPdf[] {
  return [
    ['Declarante', texto(declaracion.nombreDeclarante)],
    ['Cédula declarante', texto(declaracion.cedulaDeclarante)],
    ['Cargo declarante', texto(declaracion.cargoDeclarante)],
    ['Declarado', texto(declaracion.nombreDeclarado)],
    ['Cédula declarado', texto(declaracion.cedulaDeclarado)],
    ['Cargo declarado', texto(declaracion.cargoDeclarado)],
    ['Relación', texto(declaracion.tipoConflicto)],
    ['Año declarado', declaracion.anioDeclarado != null ? String(declaracion.anioDeclarado) : '—'],
    ['Proceso', texto(declaracion.proceso)],
    ['Subproceso', texto(declaracion.subproceso)],
    ['Municipio', texto(declaracion.municipio)],
    ['Relacionó conflicto', texto(declaracion.relacionoConflicto)],
  ];
}

function medidasDeclaracion(
  documento: PDFKit.PDFDocument,
  declaracion: Declaracion,
): {
  ancho: number;
  relleno: number;
  separacion: number;
  anchoColumna: number;
  filas: Array<Array<CampoPdf>>;
  alturas: number[];
  alto: number;
} {
  const ancho = anchoContenido(documento);
  const relleno = 12;
  const separacion = 16;
  const anchoColumna = (ancho - relleno * 2 - separacion) / 2;
  const filas = enPares(camposDeclaracion(declaracion));
  const alturas = filas.map((fila) => {
    const alto = Math.max(...fila.map(([, valor]) => altoCampo(documento, valor, anchoColumna)));
    return Math.max(19, alto) + 6;
  });
  return {
    ancho,
    relleno,
    separacion,
    anchoColumna,
    filas,
    alturas,
    alto: 52 + alturas.reduce((total, altura) => total + altura, 0),
  };
}

function altoTarjetaDeclaracion(
  documento: PDFKit.PDFDocument,
  declaracion: Declaracion,
): number {
  return medidasDeclaracion(documento, declaracion).alto;
}

function dibujarDeclaracion(
  documento: PDFKit.PDFDocument,
  persona: PersonaPdf,
  declaracion: Declaracion,
  indice: number,
): void {
  const medidas = medidasDeclaracion(documento, declaracion);
  if (documento.y + medidas.alto > limiteInferior(documento)) nuevaPagina(documento, persona);
  const y = documento.y;
  const x = DOCUMENTO_MARGEN;
  const contenidoX = x + medidas.relleno;
  const pendiente = declaracion.estadoDeclaracion === 'PENDIENTE_REVISION';

  documento
    .roundedRect(x, y, medidas.ancho, medidas.alto, 5)
    .fillAndStroke(COLORES.blanco, COLORES.borde);
  documento.rect(x, y, 3, medidas.alto).fill(pendiente ? COLORES.ambar : COLORES.verdeBorde);

  const chipY = y + 10;
  documento
    .roundedRect(contenidoX, chipY, 26, 14, 7)
    .fill(pendiente ? COLORES.ambar : COLORES.verde);
  documento
    .font('Helvetica-Bold')
    .fontSize(7)
    .fillColor(COLORES.blanco)
    .text(String(indice + 1).padStart(2, '0'), contenidoX, chipY + 4, {
      width: 26,
      align: 'center',
    });
  documento
    .font('Helvetica-Bold')
    .fontSize(9.5)
    .fillColor(COLORES.texto)
    .text(fecha(declaracion.fechaDeclaracion) || 'Sin fecha', contenidoX + 34, chipY + 4, {
      width: medidas.ancho - medidas.relleno * 2 - 34 - 130,
      ellipsis: true,
    });

  const estado = pendiente ? 'PENDIENTE' : 'VÁLIDA';
  documento.font('Helvetica-Bold').fontSize(6.5);
  const anchoEstado = Math.min(120, Math.max(54, documento.widthOfString(estado) + 14));
  const xEstado = x + medidas.ancho - medidas.relleno - anchoEstado;
  documento
    .roundedRect(xEstado, chipY, anchoEstado, 14, 7)
    .fill(pendiente ? COLORES.ambarSuave : COLORES.verdeSuave);
  documento
    .font('Helvetica-Bold')
    .fontSize(6.5)
    .fillColor(pendiente ? COLORES.ambar : COLORES.verde)
    .text(estado, xEstado, chipY + 4, {
      width: anchoEstado,
      align: 'center',
      ellipsis: true,
    });

  const fila = declaracion.filaOrigen != null ? ` · Fila ${declaracion.filaOrigen}` : '';
  documento
    .font('Helvetica')
    .fontSize(7.2)
    .fillColor(COLORES.muted)
    .text(
      `Código ${texto(declaracion.codigo)} · Hoja ${texto(declaracion.hojaOrigen)}${fila}`,
      contenidoX,
      y + 27,
      { width: medidas.ancho - medidas.relleno * 2, ellipsis: true },
    );
  documento
    .moveTo(contenidoX, y + 39)
    .lineTo(x + medidas.ancho - medidas.relleno, y + 39)
    .lineWidth(0.4)
    .strokeColor(COLORES.borde)
    .stroke();

  let yCampo = y + 44;
  medidas.filas.forEach((campos, indiceFila) => {
    if (campos[0]) {
      pintarCampo(
        documento,
        contenidoX,
        yCampo,
        medidas.anchoColumna,
        campos[0][0],
        campos[0][1],
      );
    }
    if (campos[1]) {
      pintarCampo(
        documento,
        contenidoX + medidas.anchoColumna + medidas.separacion,
        yCampo,
        medidas.anchoColumna,
        campos[1][0],
        campos[1][1],
      );
    }
    yCampo += medidas.alturas[indiceFila];
    if (indiceFila < medidas.filas.length - 1) {
      documento
        .moveTo(contenidoX, yCampo - 4)
        .lineTo(x + medidas.ancho - medidas.relleno, yCampo - 4)
        .lineWidth(0.3)
        .strokeColor(COLORES.borde)
        .stroke();
    }
  });
  documento.y = y + medidas.alto + 9;
}

function avisoSinDeclaraciones(documento: PDFKit.PDFDocument, persona: PersonaPdf): void {
  asegurarEspacio(documento, persona, 56);
  const y = documento.y;
  const ancho = anchoContenido(documento);
  documento
    .roundedRect(DOCUMENTO_MARGEN, y, ancho, 42, 5)
    .fillAndStroke(COLORES.fondo, COLORES.borde);
  documento
    .font('Helvetica')
    .fontSize(9)
    .fillColor(COLORES.secundario)
    .text('No hay declaraciones registradas para esta persona.', DOCUMENTO_MARGEN + 14, y + 16, {
      width: ancho - 28,
    });
  documento.y = y + 50;
}

function dibujarPie(documento: PDFKit.PDFDocument): void {
  const rango = documento.bufferedPageRange();
  const total = rango.count;
  for (let indice = 0; indice < total; indice += 1) {
    documento.switchToPage(rango.start + indice);
    const margenInferior = documento.page.margins.bottom;
    documento.page.margins.bottom = 0;
    const y = documento.page.height - 30;
    documento
      .moveTo(DOCUMENTO_MARGEN, y - 8)
      .lineTo(documento.page.width - DOCUMENTO_MARGEN, y - 8)
      .lineWidth(0.5)
      .strokeColor(COLORES.borde)
      .stroke();
    documento
      .font('Helvetica')
      .fontSize(7)
      .fillColor(COLORES.muted)
      .text('FR-SG-93 · Perfil y declaraciones · Documento generado automáticamente', DOCUMENTO_MARGEN, y, {
        width: anchoContenido(documento) - 90,
        lineBreak: false,
      });
    documento.text(`Página ${indice + 1} de ${total}`, DOCUMENTO_MARGEN, y, {
      width: anchoContenido(documento),
      align: 'right',
      lineBreak: false,
    });
    documento.page.margins.bottom = margenInferior;
  }
}

interface FilaReporteOrganizacion {
  gerenciaCodigo: string;
  gerenciaNombre: string;
  gerenciaOrden: number;
  subproceso: string;
  declaraciones: number;
  personas: number;
  conflictoSi: number;
  conflictoNo: number;
  conflictoSinDato: number;
  pendientesRevision: number;
}

interface ResumenGerenciaReporte {
  codigo: string;
  nombre: string;
  orden: number;
  personas: number;
  declaraciones: number;
  conflictoSi: number;
  conflictoNo: number;
  conflictoSinDato: number;
  pendientesRevision: number;
}

interface ColumnaReporte {
  header: string;
  key: string;
  width: number;
  alineacion?: 'left' | 'center' | 'right';
  numFmt?: string;
  alto?: number;
}

interface KpiReporte {
  etiqueta: string;
  valor: number;
  formato: string;
  color: string;
  colorSuave: string;
}

function porcentaje(valor: number, total: number): number {
  return total > 0 ? valor / total : 0;
}

function letraColumna(numero: number): string {
  let letra = '';
  let actual = numero;
  while (actual > 0) {
    const resto = (actual - 1) % 26;
    letra = String.fromCharCode(65 + resto) + letra;
    actual = Math.floor((actual - 1) / 26);
  }
  return letra;
}

function configurarColumnasReporte(hoja: ExcelJS.Worksheet, columnas: ColumnaReporte[]): void {
  hoja.columns = columnas.map((columna) => ({ key: columna.key, width: columna.width }));
}

function agregarTituloReporte(
  hoja: ExcelJS.Worksheet,
  titulo: string,
  subtitulo: string,
  cantidadColumnas: number,
): number {
  const ultima = letraColumna(cantidadColumnas);
  hoja.mergeCells(`A1:${ultima}1`);
  const celdaTitulo = hoja.getCell('A1');
  celdaTitulo.value = titulo;
  celdaTitulo.font = {
    name: 'Calibri',
    size: 18,
    bold: true,
    color: { argb: EXCEL_COLORES.blanco },
  };
  celdaTitulo.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXCEL_COLORES.verdeOscuro },
  };
  celdaTitulo.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  hoja.getRow(1).height = 46;

  hoja.mergeCells(`A2:${ultima}2`);
  const celdaSubtitulo = hoja.getCell('A2');
  celdaSubtitulo.value = subtitulo;
  celdaSubtitulo.font = {
    name: 'Calibri',
    size: 10,
    bold: true,
    color: { argb: EXCEL_COLORES.verde },
  };
  celdaSubtitulo.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: EXCEL_COLORES.verdeSuave },
  };
  celdaSubtitulo.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  hoja.getRow(2).height = 26;
  return 3;
}

function agregarKpisReporte(
  hoja: ExcelJS.Worksheet,
  fila: number,
  kpis: KpiReporte[],
  cantidadColumnas: number,
): number {
  const anchoBase = Math.floor(cantidadColumnas / kpis.length);
  const sobrante = cantidadColumnas % kpis.length;
  let columna = 1;

  for (let indice = 0; indice < kpis.length; indice += 1) {
    const kpi = kpis[indice];
    const ancho = anchoBase + (indice < sobrante ? 1 : 0);
    const desde = columna;
    const hasta = columna + ancho - 1;

    hoja.mergeCells(fila, desde, fila, hasta);
    const etiqueta = hoja.getCell(fila, desde);
    etiqueta.value = kpi.etiqueta.toUpperCase();
    etiqueta.font = {
      name: 'Calibri',
      size: 8,
      bold: true,
      color: { argb: kpi.color },
    };
    etiqueta.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: kpi.colorSuave },
    };
    etiqueta.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    hoja.mergeCells(fila + 1, desde, fila + 1, hasta);
    const valor = hoja.getCell(fila + 1, desde);
    valor.value = kpi.valor;
    valor.numFmt = kpi.formato;
    valor.font = {
      name: 'Calibri',
      size: 17,
      bold: true,
      color: { argb: EXCEL_COLORES.blanco },
    };
    valor.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: kpi.color },
    };
    valor.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };

    for (let actual = desde; actual <= hasta; actual += 1) {
      bordeCelda(hoja.getCell(fila, actual), kpi.color);
      bordeCelda(hoja.getCell(fila + 1, actual), kpi.color);
    }
    columna = hasta + 1;
  }

  hoja.getRow(fila).height = 22;
  hoja.getRow(fila + 1).height = 34;
  hoja.getRow(fila + 2).height = 10;
  return fila + 3;
}

function escribirEncabezadoReporte(
  hoja: ExcelJS.Worksheet,
  fila: number,
  columnas: ColumnaReporte[],
  horizontal = true,
): void {
  const actual = hoja.getRow(fila);
  columnas.forEach((columna, indice) => {
    const celda = actual.getCell(indice + 1);
    celda.value = columna.header;
    celda.font = {
      name: 'Calibri',
      size: 9.5,
      bold: true,
      color: { argb: EXCEL_COLORES.blanco },
    };
    celda.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: EXCEL_COLORES.verde },
    };
    celda.alignment = {
      vertical: 'middle',
      horizontal: columna.alineacion ?? 'left',
      wrapText: true,
    };
    bordeCelda(celda, EXCEL_COLORES.verdeOscuro);
  });
  actual.height = 46;
  hoja.views = [{ state: 'frozen', ySplit: fila }];
  hoja.autoFilter = {
    from: { row: fila, column: 1 },
    to: { row: fila, column: columnas.length },
  };
  configurarHoja(hoja, horizontal);
  hoja.pageSetup.printTitlesRow = `${fila}:${fila}`;
}

function estilizarCuerpoReporte(
  hoja: ExcelJS.Worksheet,
  filaInicial: number,
  columnas: ColumnaReporte[],
  altoPorDefecto = 26,
): void {
  let grupoAnterior: string | null = null;
  let tono = 0;
  for (let numero = filaInicial; numero <= hoja.rowCount; numero += 1) {
    const actual = hoja.getRow(numero);
    const primerValor = String(actual.getCell(1).value ?? '');
    if (primerValor !== grupoAnterior) {
      grupoAnterior = primerValor;
      tono = tono === 0 ? 1 : 0;
    }
    actual.height = Math.max(actual.height ?? 0, altoPorDefecto);
    actual.eachCell({ includeEmpty: true }, (celda, indice) => {
      const columna = columnas[indice - 1];
      if (!columna) return;
      bordeCelda(celda);
      celda.font = {
        name: 'Calibri',
        size: 9,
        color: { argb: EXCEL_COLORES.texto },
      };
      celda.alignment = {
        vertical: 'middle',
        horizontal: columna.alineacion ?? 'left',
        wrapText: true,
      };
      if (columna.numFmt) celda.numFmt = columna.numFmt;
      if (tono === 1) {
        celda.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: EXCEL_COLORES.fondo },
        };
      }
    });
  }
}

function resaltarSinClasificar(hoja: ExcelJS.Worksheet, filaInicial: number): void {
  for (let numero = filaInicial; numero <= hoja.rowCount; numero += 1) {
    const actual = hoja.getRow(numero);
    if (String(actual.getCell(1).value ?? '').trim() !== 'Sin clasificar') continue;
    actual.eachCell({ includeEmpty: true }, (celda) => {
      celda.fill = {
        type: 'pattern',
        pattern: 'solid',
        fgColor: { argb: EXCEL_COLORES.ambarSuave },
      };
      celda.font = {
        name: 'Calibri',
        size: 9,
        bold: true,
        color: { argb: EXCEL_COLORES.ambar },
      };
      bordeCelda(celda, EXCEL_COLORES.ambar);
    });
  }
}

function aplicarFilaTotal(fila: ExcelJS.Row): void {
  fila.height = 30;
  fila.eachCell({ includeEmpty: true }, (celda) => {
    celda.font = {
      name: 'Calibri',
      size: 9.5,
      bold: true,
      color: { argb: EXCEL_COLORES.blanco },
    };
    celda.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: EXCEL_COLORES.verde },
    };
    bordeCelda(celda, EXCEL_COLORES.verdeOscuro);
  });
}

function agregarEscalaColor(
  hoja: ExcelJS.Worksheet,
  referencia: string,
  desde: string,
  hasta: string,
  prioridad: number,
): void {
  hoja.addConditionalFormatting({
    ref: referencia,
    rules: [
      {
        type: 'colorScale',
        priority: prioridad,
        cfvo: [{ type: 'min' }, { type: 'max' }],
        color: [{ argb: desde }, { argb: hasta }],
      },
    ],
  });
}

@Injectable()
export class ExportacionesService {
  constructor(private readonly prisma: PrismaService) {}

  private async persona(id: string) {
    const persona = await this.prisma.persona.findUnique({
      where: { id },
      include: { declaraciones: { orderBy: { fechaDeclaracion: 'asc' } } },
    });
    if (!persona) throw new NotFoundException('Persona no encontrada');
    return persona;
  }

  async excelPersona(id: string): Promise<{ nombre: string; buffer: Buffer }> {
    const persona = await this.persona(id);
    const libro = new ExcelJS.Workbook();
    libro.creator = 'Conflictos de interés';
    libro.lastModifiedBy = 'Conflictos de interés';
    libro.created = new Date();
    libro.modified = new Date();
    libro.title = `Perfil de ${texto(persona.nombreCanonical)}`;
    libro.subject = 'Perfil y declaraciones de conflicto de interés';
    libro.keywords = 'FR-SG-93, conflictos de interés';

    const total = persona.declaraciones.length;
    const validas = persona.declaraciones.filter(
      (declaracion) => declaracion.estadoDeclaracion === 'VALIDA',
    ).length;
    const pendientes = total - validas;

    const perfil = libro.addWorksheet('Perfil');
    perfil.columns = [
      { key: 'campo', width: 32 },
      { key: 'valor', width: 82 },
    ];
    perfil.views = [{ state: 'frozen', ySplit: 5 }];

    perfil.mergeCells('A1:B1');
    const titulo = perfil.getCell('A1');
    titulo.value = 'PERFIL DE LA PERSONA';
    titulo.font = {
      name: 'Calibri',
      size: 18,
      bold: true,
      color: { argb: EXCEL_COLORES.blanco },
    };
    titulo.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: EXCEL_COLORES.verde },
    };
    titulo.alignment = { vertical: 'middle', indent: 1 };
    perfil.getRow(1).height = 42;

    perfil.mergeCells('A2:B2');
    const subtitulo = perfil.getCell('A2');
    subtitulo.value = 'Sistema de Conflictos de Interés · FR-SG-93';
    subtitulo.font = {
      name: 'Calibri',
      size: 10,
      bold: true,
      color: { argb: EXCEL_COLORES.verde },
    };
    subtitulo.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: EXCEL_COLORES.verdeSuave },
    };
    subtitulo.alignment = { vertical: 'middle', indent: 1 };
    perfil.getRow(2).height = 24;

    perfil.mergeCells('A3:B3');
    const nombre = perfil.getCell('A3');
    nombre.value = texto(persona.nombreCanonical);
    nombre.font = {
      name: 'Calibri',
      size: 18,
      bold: true,
      color: { argb: EXCEL_COLORES.texto },
    };
    nombre.alignment = { vertical: 'middle', indent: 1 };
    perfil.getRow(3).height = 36;

    const resumen: string[] = [];
    if (persona.cedulaNormalizada) resumen.push(`Cédula ${persona.cedulaNormalizada}`);
    if (persona.tipoPersona) resumen.push(persona.tipoPersona);
    resumen.push(`${total} ${total === 1 ? 'declaración' : 'declaraciones'}`);
    resumen.push(`${validas} ${validas === 1 ? 'válida' : 'válidas'}`);
    resumen.push(`${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`);
    perfil.mergeCells('A4:B4');
    const resumenCelda = perfil.getCell('A4');
    resumenCelda.value = resumen.join(' · ');
    resumenCelda.font = {
      name: 'Calibri',
      size: 10,
      color: { argb: EXCEL_COLORES.secundario },
    };
    resumenCelda.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: EXCEL_COLORES.verdeSuave },
    };
    resumenCelda.alignment = { vertical: 'middle', indent: 1, wrapText: true };
    perfil.getRow(4).height = 24;

    const generado = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'long',
      timeStyle: 'short',
    }).format(new Date());
    perfil.mergeCells('A5:B5');
    const generadoCelda = perfil.getCell('A5');
    generadoCelda.value = `Generado: ${generado} · Vigente en última sync: ${
      persona.vistoEnUltimaSync ? 'Sí' : 'No'
    }`;
    generadoCelda.font = {
      name: 'Calibri',
      size: 9,
      color: { argb: EXCEL_COLORES.muted },
    };
    generadoCelda.alignment = { vertical: 'middle', indent: 1 };
    perfil.getRow(5).height = 20;
    perfil.getRow(6).height = 8;

    let fila = filaSeccion(perfil, 7, 'DATOS DE IDENTIFICACIÓN');
    fila = datoPerfil(perfil, fila, 'Nombre canónico', texto(persona.nombreCanonical));
    fila = datoPerfil(perfil, fila, 'Cédula normalizada', texto(persona.cedulaNormalizada));
    fila = datoPerfil(perfil, fila, 'Cédula original', texto(persona.cedulaCruda));
    fila = datoPerfil(perfil, fila, 'Nombres detectados', persona.nombres.join(' / ') || '—');
    fila = datoPerfil(perfil, fila, 'Cargo actual', texto(persona.cargoActual));
    fila = datoPerfil(perfil, fila, 'Tipo de persona', texto(persona.tipoPersona));

    fila = filaSeccion(perfil, fila, 'CLASIFICACIÓN Y ESTADO');
    fila = datoPerfil(perfil, fila, 'Categorías', persona.categoriaOrigen.join(', ') || '—');
    fila = datoPerfil(perfil, fila, 'Estado en origen', texto(persona.estadoOrigen));
    fila = datoPerfil(perfil, fila, 'Estado oficial', texto(persona.estadoOficial));
    fila = datoPerfil(
      perfil,
      fila,
      'Vigente en última sync',
      persona.vistoEnUltimaSync ? 'Sí' : 'No',
    );
    fila = datoPerfil(perfil, fila, 'Total declaraciones', String(total));

    fila = filaSeccion(perfil, fila, 'AUDITORÍA');
    fila = datoPerfil(perfil, fila, 'Creado', fecha(persona.createdAt));
    fila = datoPerfil(perfil, fila, 'Actualizado', fecha(persona.updatedAt));

    perfil.mergeCells(`A${fila}:B${fila}`);
    const nota = perfil.getCell(`A${fila}`);
    nota.value = 'Documento generado automáticamente. El archivo fuente no se modifica.';
    nota.font = {
      name: 'Calibri',
      size: 8,
      italic: true,
      color: { argb: EXCEL_COLORES.muted },
    };
    nota.alignment = { vertical: 'middle', indent: 1 };
    perfil.getRow(fila).height = 22;
    configurarHoja(perfil);
    perfil.pageSetup.printArea = `A1:B${fila}`;

    const declaraciones = libro.addWorksheet('Declaraciones');
    declaraciones.columns = [
      { header: 'Hoja', key: 'hoja', width: 22 },
      { header: 'Fila', key: 'fila', width: 8 },
      { header: 'Código', key: 'codigo', width: 14 },
      { header: 'Fecha', key: 'fecha', width: 16 },
      { header: 'Declarante', key: 'declarante', width: 34 },
      { header: 'Cédula declarante', key: 'cedulaDeclarante', width: 20 },
      { header: 'Cargo declarante', key: 'cargoDeclarante', width: 30 },
      { header: 'Proceso', key: 'proceso', width: 24 },
      { header: 'Subproceso', key: 'subproceso', width: 24 },
      { header: 'Municipio', key: 'municipio', width: 18 },
      { header: 'Declarado', key: 'declarado', width: 34 },
      { header: 'Cédula declarado', key: 'cedulaDeclarado', width: 20 },
      { header: 'Cargo declarado', key: 'cargoDeclarado', width: 30 },
      { header: 'Relación', key: 'relacion', width: 20 },
      { header: 'Año declarado', key: 'anio', width: 14 },
      { header: 'Relacionó conflicto', key: 'relaciono', width: 20 },
      { header: 'Estado', key: 'estado', width: 18 },
    ];
    declaraciones.addRows(
      persona.declaraciones.map((declaracion) => ({
        hoja: declaracion.hojaOrigen,
        fila: declaracion.filaOrigen ?? '',
        codigo: texto(declaracion.codigo),
        fecha: fecha(declaracion.fechaDeclaracion),
        declarante: texto(declaracion.nombreDeclarante),
        cedulaDeclarante: texto(declaracion.cedulaDeclarante),
        cargoDeclarante: texto(declaracion.cargoDeclarante),
        proceso: texto(declaracion.proceso),
        subproceso: texto(declaracion.subproceso),
        municipio: texto(declaracion.municipio),
        declarado: texto(declaracion.nombreDeclarado),
        cedulaDeclarado: texto(declaracion.cedulaDeclarado),
        cargoDeclarado: texto(declaracion.cargoDeclarado),
        relacion: texto(declaracion.tipoConflicto),
        anio: declaracion.anioDeclarado ?? '',
        relaciono: texto(declaracion.relacionoConflicto),
        estado: declaracion.estadoDeclaracion === 'VALIDA' ? 'Válida' : 'Pendiente',
      })),
    );
    prepararHoja(declaraciones, { horizontal: true });
    estilizarFilas(declaraciones, 'estado');

    const historial = libro.addWorksheet('Historial');
    historial.columns = [
      { header: 'Posición', key: 'posicion', width: 10 },
      { header: 'Fecha', key: 'fecha', width: 16 },
      { header: 'Declarante', key: 'declarante', width: 34 },
      { header: 'Cédula declarante', key: 'cedulaDeclarante', width: 20 },
      { header: 'Cargo declarante', key: 'cargoDeclarante', width: 30 },
      { header: 'Declarado', key: 'declarado', width: 34 },
      { header: 'Relación', key: 'relacion', width: 20 },
      { header: 'Proceso', key: 'proceso', width: 24 },
      { header: 'Subproceso', key: 'subproceso', width: 24 },
      { header: 'Municipio', key: 'municipio', width: 18 },
      { header: 'Hoja', key: 'hoja', width: 22 },
      { header: 'Estado', key: 'estado', width: 18 },
    ];
    historial.addRows(
      persona.declaraciones.map((declaracion, indice) => ({
        posicion: indice + 1,
        fecha: fecha(declaracion.fechaDeclaracion),
        declarante: texto(declaracion.nombreDeclarante),
        cedulaDeclarante: texto(declaracion.cedulaDeclarante),
        cargoDeclarante: texto(declaracion.cargoDeclarante),
        declarado: texto(declaracion.nombreDeclarado),
        relacion: texto(declaracion.tipoConflicto),
        proceso: texto(declaracion.proceso),
        subproceso: texto(declaracion.subproceso),
        municipio: texto(declaracion.municipio),
        hoja: declaracion.hojaOrigen,
        estado: declaracion.estadoDeclaracion === 'VALIDA' ? 'Válida' : 'Pendiente',
      })),
    );
    prepararHoja(historial, { horizontal: true });
    estilizarFilas(historial, 'estado');

    const contenido = await libro.xlsx.writeBuffer();
    return {
      nombre: nombreArchivo(persona.nombreCanonical ?? persona.cedulaNormalizada ?? 'persona', 'xlsx'),
      buffer: Buffer.from(contenido),
    };
  }

  private async datosReporteOrganizacion(): Promise<FilaReporteOrganizacion[]> {
    return this.prisma.$queryRaw<FilaReporteOrganizacion[]>`
      WITH RECURSIVE unidades AS (
        SELECT id, codigo, nombre, tipo, "padreId", id AS raiz_id, codigo AS raiz_codigo, nombre AS raiz_nombre, orden AS raiz_orden
        FROM "UnidadOrganizacional"
        WHERE "padreId" IS NULL AND activa = true
        UNION ALL
        SELECT u.id, u.codigo, u.nombre, u.tipo, u."padreId", un.raiz_id, un.raiz_codigo, un.raiz_nombre, un.raiz_orden
        FROM "UnidadOrganizacional" u
        JOIN unidades un ON u."padreId" = un.id
        WHERE u.activa = true
      ),
      actual AS (
        SELECT a."personaId", u.raiz_codigo, u.raiz_nombre, u.raiz_orden
        FROM "AsignacionOrganizacionalPersona" a
        JOIN unidades u ON u.id = a."unidadId"
        WHERE a.vigente = true AND a."unidadId" IS NOT NULL
      ),
      decl AS (
        SELECT DISTINCT ON (d."hojaOrigen", d."claveNatural")
          d."hojaOrigen",
          d."claveNatural",
          d."personaId",
          COALESCE(NULLIF(BTRIM(d.subproceso), ''), 'Sin subproceso') AS subproceso,
          CASE
            WHEN UPPER(BTRIM(COALESCE(d."relacionoConflicto", ''))) = 'SI' THEN 'SI'
            WHEN UPPER(BTRIM(COALESCE(d."relacionoConflicto", ''))) = 'NO' THEN 'NO'
            ELSE 'SIN_DATO'
          END AS conflicto,
          d."estadoDeclaracion"::text AS estado
        FROM "Declaracion" d
        ORDER BY d."hojaOrigen", d."claveNatural", d."fechaDeclaracion" DESC NULLS LAST, d."createdAt" DESC
      )
      SELECT
        COALESCE(actual.raiz_codigo, 'SIN_CLASIFICAR') AS "gerenciaCodigo",
        COALESCE(actual.raiz_nombre, 'Sin clasificar') AS "gerenciaNombre",
        COALESCE(actual.raiz_orden, 9999)::int AS "gerenciaOrden",
        decl.subproceso AS subproceso,
        COUNT(*)::int AS declaraciones,
        COUNT(DISTINCT decl."personaId")::int AS personas,
        COUNT(*) FILTER (WHERE decl.conflicto = 'SI')::int AS "conflictoSi",
        COUNT(*) FILTER (WHERE decl.conflicto = 'NO')::int AS "conflictoNo",
        COUNT(*) FILTER (WHERE decl.conflicto = 'SIN_DATO')::int AS "conflictoSinDato",
        COUNT(*) FILTER (WHERE decl.estado = 'PENDIENTE_REVISION')::int AS "pendientesRevision"
      FROM decl
      LEFT JOIN actual ON actual."personaId" = decl."personaId"
      GROUP BY 1, 2, 3, 4
      ORDER BY 3, 1, 5 DESC, 4
    `;
  }

  private async personasPorGerenciaReporte(): Promise<Map<string, number>> {
    const filas = await this.prisma.$queryRaw<Array<{ gerenciaCodigo: string; personas: number }>>`
      WITH RECURSIVE unidades AS (
        SELECT id, "padreId", codigo AS raiz_codigo
        FROM "UnidadOrganizacional"
        WHERE "padreId" IS NULL AND activa = true
        UNION ALL
        SELECT u.id, u."padreId", un.raiz_codigo
        FROM "UnidadOrganizacional" u
        JOIN unidades un ON u."padreId" = un.id
        WHERE u.activa = true
      ),
      actual AS (
        SELECT a."personaId", u.raiz_codigo
        FROM "AsignacionOrganizacionalPersona" a
        JOIN unidades u ON u.id = a."unidadId"
        WHERE a.vigente = true AND a."unidadId" IS NOT NULL
      ),
      decl AS (
        SELECT DISTINCT ON (d."hojaOrigen", d."claveNatural") d."personaId"
        FROM "Declaracion" d
        ORDER BY d."hojaOrigen", d."claveNatural", d."fechaDeclaracion" DESC NULLS LAST, d."createdAt" DESC
      )
      SELECT COALESCE(actual.raiz_codigo, 'SIN_CLASIFICAR') AS "gerenciaCodigo",
             COUNT(DISTINCT decl."personaId")::int AS personas
      FROM decl
      LEFT JOIN actual ON actual."personaId" = decl."personaId"
      GROUP BY 1
    `;
    return new Map(filas.map((fila) => [fila.gerenciaCodigo, fila.personas]));
  }

  async excelReporteOrganizacion(): Promise<{ nombre: string; buffer: Buffer }> {
    const [filas, personasPorGerencia] = await Promise.all([
      this.datosReporteOrganizacion(),
      this.personasPorGerenciaReporte(),
    ]);
    const generado = new Date();
    const libro = new ExcelJS.Workbook();
    libro.creator = 'Conflictos de interés';
    libro.lastModifiedBy = 'Conflictos de interés';
    libro.created = generado;
    libro.modified = generado;
    libro.title = 'Reporte de declaraciones por gerencia y subproceso';
    libro.subject = 'Declaraciones únicas por gerencia y subproceso';
    libro.keywords = 'FR-SG-93, conflictos de interés, gerencias, subprocesos';

    const gerencias = new Map<string, ResumenGerenciaReporte>();
    for (const fila of filas) {
      const actual = gerencias.get(fila.gerenciaCodigo) ?? {
        codigo: fila.gerenciaCodigo,
        nombre: fila.gerenciaNombre,
        orden: fila.gerenciaOrden,
        personas: personasPorGerencia.get(fila.gerenciaCodigo) ?? 0,
        declaraciones: 0,
        conflictoSi: 0,
        conflictoNo: 0,
        conflictoSinDato: 0,
        pendientesRevision: 0,
      };
      actual.declaraciones += fila.declaraciones;
      actual.conflictoSi += fila.conflictoSi;
      actual.conflictoNo += fila.conflictoNo;
      actual.conflictoSinDato += fila.conflictoSinDato;
      actual.pendientesRevision += fila.pendientesRevision;
      gerencias.set(fila.gerenciaCodigo, actual);
    }

    const resumenGerencias = [...gerencias.values()].sort(
      (a, b) => a.orden - b.orden || a.nombre.localeCompare(b.nombre, 'es'),
    );
    const total = resumenGerencias.reduce(
      (acum, fila) => ({
        personas: acum.personas + fila.personas,
        declaraciones: acum.declaraciones + fila.declaraciones,
        conflictoSi: acum.conflictoSi + fila.conflictoSi,
        conflictoNo: acum.conflictoNo + fila.conflictoNo,
        conflictoSinDato: acum.conflictoSinDato + fila.conflictoSinDato,
        pendientesRevision: acum.pendientesRevision + fila.pendientesRevision,
      }),
      {
        personas: 0,
        declaraciones: 0,
        conflictoSi: 0,
        conflictoNo: 0,
        conflictoSinDato: 0,
        pendientesRevision: 0,
      },
    );

    const generadoTexto = new Intl.DateTimeFormat('es-CO', {
      dateStyle: 'full',
      timeStyle: 'short',
    }).format(generado);
    const subtitulo = `Declaraciones únicas por gerencia y subproceso · Generado ${generadoTexto} · FR-SG-93`;

    const columnasResumen: ColumnaReporte[] = [
      { header: 'Gerencia', key: 'gerencia', width: 36, alineacion: 'left' },
      { header: 'Personas', key: 'personas', width: 12, alineacion: 'center', numFmt: '#,##0' },
      {
        header: 'Declaraciones\núnicas',
        key: 'declaraciones',
        width: 18,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: '%\ndeclaraciones',
        key: 'porcentajeDeclaraciones',
        width: 14,
        alineacion: 'center',
        numFmt: '0.0%',
      },
      {
        header: '%\npersonas',
        key: 'porcentajePersonas',
        width: 12,
        alineacion: 'center',
        numFmt: '0.0%',
      },
      {
        header: 'Promedio\ndecl./persona',
        key: 'promedio',
        width: 18,
        alineacion: 'center',
        numFmt: '0.00',
      },
      {
        header: 'Con conflicto\n(SI)',
        key: 'si',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: 'Sin conflicto\n(NO)',
        key: 'no',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: 'Sin dato\nconflicto',
        key: 'sinDato',
        width: 14,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      { header: '% SI', key: 'porcentajeSi', width: 10, alineacion: 'center', numFmt: '0.0%' },
      {
        header: 'Pendientes\nrevisión',
        key: 'pendientes',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: '% pendientes\nrevisión',
        key: 'porcentajePendientes',
        width: 16,
        alineacion: 'center',
        numFmt: '0.0%',
      },
    ];

    const hojaResumen = libro.addWorksheet('Resumen gerencias', {
      properties: { tabColor: { argb: EXCEL_COLORES.verde } },
    });
    configurarColumnasReporte(hojaResumen, columnasResumen);
    agregarTituloReporte(hojaResumen, 'DECLARACIONES POR GERENCIA', subtitulo, columnasResumen.length);
    const filaEncabezadoResumen = agregarKpisReporte(
      hojaResumen,
      3,
      [
        {
          etiqueta: 'Declaraciones únicas',
          valor: total.declaraciones,
          formato: '#,##0',
          color: EXCEL_COLORES.verde,
          colorSuave: EXCEL_COLORES.verdeSuave,
        },
        {
          etiqueta: 'Personas',
          valor: total.personas,
          formato: '#,##0',
          color: EXCEL_COLORES.celeste,
          colorSuave: EXCEL_COLORES.celesteSuave,
        },
        {
          etiqueta: 'Con conflicto (SI)',
          valor: total.conflictoSi,
          formato: '#,##0',
          color: EXCEL_COLORES.ambar,
          colorSuave: EXCEL_COLORES.ambarSuave,
        },
        {
          etiqueta: 'Pendientes revisión',
          valor: total.pendientesRevision,
          formato: '#,##0',
          color: EXCEL_COLORES.rojo,
          colorSuave: EXCEL_COLORES.rojoSuave,
        },
      ],
      columnasResumen.length,
    );
    escribirEncabezadoReporte(hojaResumen, filaEncabezadoResumen, columnasResumen);

    for (const gerencia of resumenGerencias) {
      hojaResumen.addRow({
        gerencia: gerencia.nombre,
        personas: gerencia.personas,
        declaraciones: gerencia.declaraciones,
        porcentajeDeclaraciones: porcentaje(gerencia.declaraciones, total.declaraciones),
        porcentajePersonas: porcentaje(gerencia.personas, total.personas),
        promedio: gerencia.personas > 0 ? gerencia.declaraciones / gerencia.personas : 0,
        si: gerencia.conflictoSi,
        no: gerencia.conflictoNo,
        sinDato: gerencia.conflictoSinDato,
        porcentajeSi: porcentaje(gerencia.conflictoSi, gerencia.declaraciones),
        pendientes: gerencia.pendientesRevision,
        porcentajePendientes: porcentaje(gerencia.pendientesRevision, gerencia.declaraciones),
      });
    }
    const filaTotalResumen = hojaResumen.addRow({
      gerencia: 'Total general',
      personas: total.personas,
      declaraciones: total.declaraciones,
      porcentajeDeclaraciones: 1,
      porcentajePersonas: 1,
      promedio: total.personas > 0 ? total.declaraciones / total.personas : 0,
      si: total.conflictoSi,
      no: total.conflictoNo,
      sinDato: total.conflictoSinDato,
      porcentajeSi: porcentaje(total.conflictoSi, total.declaraciones),
      pendientes: total.pendientesRevision,
      porcentajePendientes: porcentaje(total.pendientesRevision, total.declaraciones),
    });
    estilizarCuerpoReporte(hojaResumen, filaEncabezadoResumen + 1, columnasResumen);
    aplicarFilaTotal(filaTotalResumen);
    resaltarSinClasificar(hojaResumen, filaEncabezadoResumen + 1);

    const primeraFilaResumen = filaEncabezadoResumen + 1;
    const ultimaFilaResumen = filaTotalResumen.number - 1;
    if (ultimaFilaResumen >= primeraFilaResumen) {
      const letra = (key: string) =>
        letraColumna(columnasResumen.findIndex((columna) => columna.key === key) + 1);
      agregarEscalaColor(
        hojaResumen,
        `${letra('declaraciones')}${primeraFilaResumen}:${letra('declaraciones')}${ultimaFilaResumen}`,
        'FFF0FDF4',
        'FF6EE7B7',
        1,
      );
      agregarEscalaColor(
        hojaResumen,
        `${letra('porcentajeSi')}${primeraFilaResumen}:${letra('porcentajeSi')}${ultimaFilaResumen}`,
        'FFFFFBEB',
        'FFFCD34D',
        2,
      );
      agregarEscalaColor(
        hojaResumen,
        `${letra('porcentajePendientes')}${primeraFilaResumen}:${letra('porcentajePendientes')}${ultimaFilaResumen}`,
        'FFFEF2F2',
        'FFFCA5A5',
        3,
      );
    }
    hojaResumen.pageSetup.printArea = `A1:${letraColumna(columnasResumen.length)}${filaTotalResumen.number}`;

    const columnasDetalle: ColumnaReporte[] = [
      { header: 'Gerencia', key: 'gerencia', width: 36, alineacion: 'left' },
      { header: 'Subproceso', key: 'subproceso', width: 36, alineacion: 'left' },
      { header: 'Personas', key: 'personas', width: 12, alineacion: 'center', numFmt: '#,##0' },
      {
        header: 'Declaraciones\núnicas',
        key: 'declaraciones',
        width: 18,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: '% dentro de\ngerencia',
        key: 'porcentajeGerencia',
        width: 17,
        alineacion: 'center',
        numFmt: '0.0%',
      },
      {
        header: '% del\ntotal',
        key: 'porcentajeTotal',
        width: 13,
        alineacion: 'center',
        numFmt: '0.0%',
      },
      {
        header: 'Con conflicto\n(SI)',
        key: 'si',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: 'Sin conflicto\n(NO)',
        key: 'no',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: 'Sin dato\nconflicto',
        key: 'sinDato',
        width: 14,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      { header: '% SI', key: 'porcentajeSi', width: 10, alineacion: 'center', numFmt: '0.0%' },
      {
        header: 'Pendientes\nrevisión',
        key: 'pendientes',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: '% pendientes\nrevisión',
        key: 'porcentajePendientes',
        width: 16,
        alineacion: 'center',
        numFmt: '0.0%',
      },
    ];

    const hojaDetalle = libro.addWorksheet('Gerencia y subproceso', {
      properties: { tabColor: { argb: EXCEL_COLORES.celeste } },
    });
    configurarColumnasReporte(hojaDetalle, columnasDetalle);
    agregarTituloReporte(
      hojaDetalle,
      'DETALLE POR GERENCIA Y SUBPROCESO',
      subtitulo,
      columnasDetalle.length,
    );
    hojaDetalle.getRow(3).height = 10;
    const filaEncabezadoDetalle = 4;
    escribirEncabezadoReporte(hojaDetalle, filaEncabezadoDetalle, columnasDetalle);
    hojaDetalle.properties.tabColor = { argb: EXCEL_COLORES.celeste };

    const filasOrdenadas = [...filas].sort(
      (a, b) =>
        a.gerenciaOrden - b.gerenciaOrden ||
        a.gerenciaNombre.localeCompare(b.gerenciaNombre, 'es') ||
        Number(a.subproceso === 'Sin subproceso') - Number(b.subproceso === 'Sin subproceso') ||
        b.declaraciones - a.declaraciones ||
        a.subproceso.localeCompare(b.subproceso, 'es'),
    );
    for (const fila of filasOrdenadas) {
      const gerencia = gerencias.get(fila.gerenciaCodigo);
      hojaDetalle.addRow({
        gerencia: fila.gerenciaNombre,
        subproceso: fila.subproceso,
        personas: fila.personas,
        declaraciones: fila.declaraciones,
        porcentajeGerencia: porcentaje(fila.declaraciones, gerencia?.declaraciones ?? 0),
        porcentajeTotal: porcentaje(fila.declaraciones, total.declaraciones),
        si: fila.conflictoSi,
        no: fila.conflictoNo,
        sinDato: fila.conflictoSinDato,
        porcentajeSi: porcentaje(fila.conflictoSi, fila.declaraciones),
        pendientes: fila.pendientesRevision,
        porcentajePendientes: porcentaje(fila.pendientesRevision, fila.declaraciones),
      });
    }
    estilizarCuerpoReporte(hojaDetalle, filaEncabezadoDetalle + 1, columnasDetalle);
    resaltarSinClasificar(hojaDetalle, filaEncabezadoDetalle + 1);
    const primeraFilaDetalle = filaEncabezadoDetalle + 1;
    const ultimaFilaDetalle = hojaDetalle.rowCount;
    if (ultimaFilaDetalle >= primeraFilaDetalle) {
      const letra = (key: string) =>
        letraColumna(columnasDetalle.findIndex((columna) => columna.key === key) + 1);
      agregarEscalaColor(
        hojaDetalle,
        `${letra('declaraciones')}${primeraFilaDetalle}:${letra('declaraciones')}${ultimaFilaDetalle}`,
        'FFF0FDF4',
        'FF6EE7B7',
        1,
      );
      agregarEscalaColor(
        hojaDetalle,
        `${letra('porcentajeSi')}${primeraFilaDetalle}:${letra('porcentajeSi')}${ultimaFilaDetalle}`,
        'FFFFFBEB',
        'FFFCD34D',
        2,
      );
      agregarEscalaColor(
        hojaDetalle,
        `${letra('porcentajePendientes')}${primeraFilaDetalle}:${letra('porcentajePendientes')}${ultimaFilaDetalle}`,
        'FFFEF2F2',
        'FFFCA5A5',
        3,
      );
    }
    hojaDetalle.pageSetup.printArea = `A1:${letraColumna(columnasDetalle.length)}${hojaDetalle.rowCount}`;

    const columnasTop: ColumnaReporte[] = [
      { header: '#', key: 'ranking', width: 6, alineacion: 'center', numFmt: '0' },
      { header: 'Gerencia', key: 'gerencia', width: 36, alineacion: 'left' },
      { header: 'Subproceso', key: 'subproceso', width: 38, alineacion: 'left' },
      {
        header: 'Declaraciones\núnicas',
        key: 'declaraciones',
        width: 18,
        alineacion: 'center',
        numFmt: '#,##0',
      },
      {
        header: '% dentro de\ngerencia',
        key: 'porcentajeGerencia',
        width: 17,
        alineacion: 'center',
        numFmt: '0.0%',
      },
      {
        header: '% del\ntotal',
        key: 'porcentajeTotal',
        width: 13,
        alineacion: 'center',
        numFmt: '0.0%',
      },
      { header: '% SI', key: 'porcentajeSi', width: 10, alineacion: 'center', numFmt: '0.0%' },
      {
        header: 'Pendientes\nrevisión',
        key: 'pendientes',
        width: 15,
        alineacion: 'center',
        numFmt: '#,##0',
      },
    ];

    const hojaTop = libro.addWorksheet('Top subprocesos', {
      properties: { tabColor: { argb: EXCEL_COLORES.ambar } },
    });
    configurarColumnasReporte(hojaTop, columnasTop);
    agregarTituloReporte(
      hojaTop,
      'TOP 10 SUBPROCESOS POR GERENCIA',
      subtitulo,
      columnasTop.length,
    );
    hojaTop.getRow(3).height = 10;
    const filaEncabezadoTop = 4;
    escribirEncabezadoReporte(hojaTop, filaEncabezadoTop, columnasTop);
    hojaTop.properties.tabColor = { argb: EXCEL_COLORES.ambar };

    for (const gerencia of resumenGerencias) {
      const top = filasOrdenadas
        .filter(
          (fila) =>
            fila.gerenciaCodigo === gerencia.codigo && fila.subproceso !== 'Sin subproceso',
        )
        .slice(0, 10);
      top.forEach((fila, indice) => {
        hojaTop.addRow({
          ranking: indice + 1,
          gerencia: fila.gerenciaNombre,
          subproceso: fila.subproceso,
          declaraciones: fila.declaraciones,
          porcentajeGerencia: porcentaje(fila.declaraciones, gerencia.declaraciones),
          porcentajeTotal: porcentaje(fila.declaraciones, total.declaraciones),
          porcentajeSi: porcentaje(fila.conflictoSi, fila.declaraciones),
          pendientes: fila.pendientesRevision,
        });
      });
    }
    estilizarCuerpoReporte(hojaTop, filaEncabezadoTop + 1, columnasTop);
    resaltarSinClasificar(hojaTop, filaEncabezadoTop + 1);
    const primeraFilaTop = filaEncabezadoTop + 1;
    const ultimaFilaTop = hojaTop.rowCount;
    if (ultimaFilaTop >= primeraFilaTop) {
      const letra = (key: string) =>
        letraColumna(columnasTop.findIndex((columna) => columna.key === key) + 1);
      agregarEscalaColor(
        hojaTop,
        `${letra('declaraciones')}${primeraFilaTop}:${letra('declaraciones')}${ultimaFilaTop}`,
        'FFF0FDF4',
        'FF6EE7B7',
        1,
      );
      for (let numero = primeraFilaTop; numero <= ultimaFilaTop; numero += 1) {
        const fila = hojaTop.getRow(numero);
        const ranking = Number(fila.getCell(1).value);
        if (!Number.isFinite(ranking) || ranking < 1 || ranking > 3) continue;
        const celda = fila.getCell(1);
        celda.font = {
          name: 'Calibri',
          size: 9,
          bold: true,
          color: { argb: EXCEL_COLORES.verde },
        };
        celda.fill = {
          type: 'pattern',
          pattern: 'solid',
          fgColor: { argb: EXCEL_COLORES.verdeSuave },
        };
      }
    }
    hojaTop.pageSetup.printArea = `A1:${letraColumna(columnasTop.length)}${hojaTop.rowCount}`;

    const columnasDefiniciones: ColumnaReporte[] = [
      { header: 'Campo', key: 'campo', width: 32, alineacion: 'left', alto: 34 },
      { header: 'Definición', key: 'definicion', width: 110, alineacion: 'left', alto: 34 },
    ];

    const hojaDef = libro.addWorksheet('Definiciones', {
      properties: { tabColor: { argb: EXCEL_COLORES.muted } },
    });
    configurarColumnasReporte(hojaDef, columnasDefiniciones);
    agregarTituloReporte(
      hojaDef,
      'DEFINICIONES Y CRITERIOS DEL REPORTE',
      subtitulo,
      columnasDefiniciones.length,
    );
    hojaDef.getRow(3).height = 10;
    const filaEncabezadoDef = 4;
    escribirEncabezadoReporte(hojaDef, filaEncabezadoDef, columnasDefiniciones);
    hojaDef.properties.tabColor = { argb: EXCEL_COLORES.muted };
    const definiciones: Array<[string, string]> = [
      ['Fecha de generación', generadoTexto],
      [
        'Declaración única',
        'Conteo distinto por combinación hojaOrigen + claveNatural. Evita inflar totales por duplicados exactos.',
      ],
      [
        'Gerencia',
        'Gerencia raíz vigente de la persona según AsignacionOrganizacionalPersona activa. Si no tiene asignación vigente, se reporta como "Sin clasificar".',
      ],
      [
        'Subproceso',
        'Valor del campo Declaracion.subproceso. Los valores vacíos o nulos se muestran como "Sin subproceso". No se fusionan nombres parecidos automáticamente.',
      ],
      ['Personas', 'Cantidad de personas únicas (personaId) con declaraciones en el cruce/gerencia.'],
      [
        'Con conflicto (SI)',
        'Declaraciones únicas cuyo campo relacionoConflicto es SI (normalizado).',
      ],
      [
        'Sin conflicto (NO)',
        'Declaraciones únicas cuyo campo relacionoConflicto es NO (normalizado).',
      ],
      ['Sin dato conflicto', 'Declaraciones únicas sin valor SI/NO en relacionoConflicto.'],
      [
        'Pendientes revisión',
        'Declaraciones únicas con estadoDeclaracion = PENDIENTE_REVISION.',
      ],
      ['Fuente', 'Datos del sistema Conflictos de interés. El reporte no modifica datos fuente.'],
    ];
    definiciones.forEach(([campo, definicion]) => hojaDef.addRow({ campo, definicion }));
    estilizarCuerpoReporte(hojaDef, filaEncabezadoDef + 1, columnasDefiniciones, 32);
    hojaDef.pageSetup.printArea = `A1:${letraColumna(columnasDefiniciones.length)}${hojaDef.rowCount}`;

    const contenido = await libro.xlsx.writeBuffer();
    const stamp = generado.toISOString().slice(0, 10);
    return {
      nombre: `reporte-gerencias-subprocesos-${stamp}.xlsx`,
      buffer: Buffer.from(contenido),
    };
  }

  async pdfPersona(id: string): Promise<{ nombre: string; buffer: Buffer }> {
    const persona = await this.persona(id);
    const documento = new PDFDocument({
      size: 'A4',
      margins: {
        top: DOCUMENTO_MARGEN,
        bottom: DOCUMENTO_PIE,
        left: DOCUMENTO_MARGEN,
        right: DOCUMENTO_MARGEN,
      },
      bufferPages: true,
      info: {
        Title: `Perfil de ${texto(persona.nombreCanonical)}`,
        Author: 'Conflictos de interés',
        Subject: 'Perfil y declaraciones de conflicto de interés',
        Creator: 'Conflictos de interés · FR-SG-93',
      },
    });
    const partes: Buffer[] = [];
    const listo = new Promise<Buffer>((resolve, reject) => {
      documento.on('data', (parte: Buffer) => partes.push(parte));
      documento.on('end', () => resolve(Buffer.concat(partes)));
      documento.on('error', reject);
    });

    encabezadoPrincipal(documento, persona);
    tarjetasResumen(documento, persona);

    tituloSeccion(documento, persona, 'DATOS DE IDENTIFICACIÓN');
    tablaPerfil(documento, persona);
    documento.y += 10;

    const total = persona.declaraciones.length;
    const validas = persona.declaraciones.filter(
      (declaracion) => declaracion.estadoDeclaracion === 'VALIDA',
    ).length;
    const pendientes = total - validas;
    if (total > 0) {
      asegurarEspacio(
        documento,
        persona,
        34 + altoTarjetaDeclaracion(documento, persona.declaraciones[0]),
      );
    }
    tituloSeccion(
      documento,
      persona,
      'DECLARACIONES E HISTORIAL',
      total === 0
        ? 'Sin registros'
        : `${total} ${total === 1 ? 'registro' : 'registros'} · ${validas} ${
            validas === 1 ? 'válida' : 'válidas'
          } · ${pendientes} ${pendientes === 1 ? 'pendiente' : 'pendientes'}`,
    );

    if (total === 0) {
      avisoSinDeclaraciones(documento, persona);
    } else {
      persona.declaraciones.forEach((declaracion, indice) => {
        dibujarDeclaracion(documento, persona, declaracion, indice);
      });
    }

    dibujarPie(documento);
    documento.end();
    return {
      nombre: nombreArchivo(persona.nombreCanonical ?? persona.cedulaNormalizada ?? 'persona', 'pdf'),
      buffer: await listo,
    };
  }
}
