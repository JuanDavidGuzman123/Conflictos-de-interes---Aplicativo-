import { Injectable, NotFoundException } from '@nestjs/common';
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

function prepararHoja(hoja: ExcelJS.Worksheet): void {
  hoja.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  hoja.getRow(1).fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF047857' },
  };
  hoja.getRow(1).alignment = { vertical: 'middle' };
  hoja.views = [{ state: 'frozen', ySplit: 1 }];
  hoja.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: 1, column: Math.max(1, hoja.columnCount) },
  };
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
    libro.created = new Date();

    const perfil = libro.addWorksheet('Perfil');
    perfil.columns = [
      { header: 'Campo', key: 'campo', width: 30 },
      { header: 'Valor', key: 'valor', width: 70 },
    ];
    perfil.addRows([
      { campo: 'Nombre canónico', valor: texto(persona.nombreCanonical) },
      { campo: 'Cédula normalizada', valor: texto(persona.cedulaNormalizada) },
      { campo: 'Cédula original', valor: texto(persona.cedulaCruda) },
      { campo: 'Nombres detectados', valor: persona.nombres.join(' / ') || '—' },
      { campo: 'Cargo actual', valor: texto(persona.cargoActual) },
      { campo: 'Tipo de persona', valor: texto(persona.tipoPersona) },
      { campo: 'Categorías', valor: persona.categoriaOrigen.join(', ') || '—' },
      { campo: 'Estado en origen', valor: texto(persona.estadoOrigen) },
      { campo: 'Estado oficial', valor: texto(persona.estadoOficial) },
      { campo: 'Vigente en última sync', valor: persona.vistoEnUltimaSync ? 'Sí' : 'No' },
      { campo: 'Creado', valor: fecha(persona.createdAt) },
      { campo: 'Actualizado', valor: fecha(persona.updatedAt) },
      { campo: 'Declaraciones', valor: String(persona.declaraciones.length) },
    ]);
    prepararHoja(perfil);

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
        estado: declaracion.estadoDeclaracion,
      })),
    );
    prepararHoja(declaraciones);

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
        estado: declaracion.estadoDeclaracion,
      })),
    );
    prepararHoja(historial);

    const contenido = await libro.xlsx.writeBuffer();
    return {
      nombre: nombreArchivo(persona.nombreCanonical ?? persona.cedulaNormalizada ?? 'persona', 'xlsx'),
      buffer: Buffer.from(contenido),
    };
  }

  async pdfPersona(id: string): Promise<{ nombre: string; buffer: Buffer }> {
    const persona = await this.persona(id);
    const documento = new PDFDocument({
      size: 'A4',
      margin: 40,
      info: {
        Title: `Perfil de ${texto(persona.nombreCanonical)}`,
        Author: 'Conflictos de interés',
      },
    });
    const partes: Buffer[] = [];
    const listo = new Promise<Buffer>((resolve, reject) => {
      documento.on('data', (parte: Buffer) => partes.push(parte));
      documento.on('end', () => resolve(Buffer.concat(partes)));
      documento.on('error', reject);
    });

    documento.fontSize(18).fillColor('#065f46').text('Perfil de la persona');
    documento
      .fontSize(9)
      .fillColor('#78716c')
      .text(`Generado: ${new Intl.DateTimeFormat('es-CO', { dateStyle: 'long', timeStyle: 'short' }).format(new Date())}`);
    documento.moveDown();
    documento.fontSize(16).fillColor('#1c1917').text(texto(persona.nombreCanonical));
    documento.moveDown(0.5);

    const campos: Array<[string, string]> = [
      ['Cédula normalizada', texto(persona.cedulaNormalizada)],
      ['Cédula original', texto(persona.cedulaCruda)],
      ['Nombres detectados', persona.nombres.join(' / ') || '—'],
      ['Cargo actual', texto(persona.cargoActual)],
      ['Tipo de persona', texto(persona.tipoPersona)],
      ['Categorías', persona.categoriaOrigen.join(', ') || '—'],
      ['Estado en origen', texto(persona.estadoOrigen)],
      ['Estado oficial', texto(persona.estadoOficial)],
      ['Vigente en última sync', persona.vistoEnUltimaSync ? 'Sí' : 'No'],
    ];
    for (const [etiqueta, valor] of campos) {
      documento.fontSize(8).fillColor('#78716c').text(etiqueta);
      documento.fontSize(10).fillColor('#1c1917').text(valor);
      documento.moveDown(0.25);
    }

    documento.moveDown(0.8);
    documento.fontSize(13).fillColor('#065f46').text('Declaraciones e historial');
    documento.moveDown(0.4);

    if (persona.declaraciones.length === 0) {
      documento.fontSize(10).fillColor('#57534e').text('No hay declaraciones registradas.');
    } else {
      persona.declaraciones.forEach((declaracion, indice) => {
        if (documento.y > 720) documento.addPage();
        documento
          .fontSize(10)
          .fillColor('#1c1917')
          .text(`${indice + 1}. ${fecha(declaracion.fechaDeclaracion) || 'Sin fecha'} · ${declaracion.hojaOrigen}`);
        documento
          .fontSize(9)
          .fillColor('#57534e')
          .text(
            `Declarante: ${texto(declaracion.nombreDeclarante)} (${texto(declaracion.cedulaDeclarante)})`,
          );
        documento.text(
          `Declarado: ${texto(declaracion.nombreDeclarado)} · Relación: ${texto(declaracion.tipoConflicto)}`,
        );
        documento.text(
          `Proceso: ${texto(declaracion.proceso)} · Subproceso: ${texto(declaracion.subproceso)} · Municipio: ${texto(declaracion.municipio)}`,
        );
        documento.moveDown(0.55);
      });
    }

    documento.end();
    return {
      nombre: nombreArchivo(persona.nombreCanonical ?? persona.cedulaNormalizada ?? 'persona', 'pdf'),
      buffer: await listo,
    };
  }
}
