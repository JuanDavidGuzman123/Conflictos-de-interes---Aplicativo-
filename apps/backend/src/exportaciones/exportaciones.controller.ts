import { Controller, Get, Param, Res } from '@nestjs/common';
import type { Response } from 'express';
import { ExportacionesService } from './exportaciones.service';

@Controller('exportaciones')
export class ExportacionesController {
  constructor(private readonly exportaciones: ExportacionesService) {}

  @Get('organizacion/gerencias.xlsx')
  async excelReporteOrganizacion(@Res() respuesta: Response): Promise<void> {
    const archivo = await this.exportaciones.excelReporteOrganizacion();
    respuesta.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${archivo.nombre}"`,
      'Content-Length': String(archivo.buffer.length),
    });
    respuesta.send(archivo.buffer);
  }

  @Get('personas/:id/excel')
  async excelPersona(@Param('id') id: string, @Res() respuesta: Response): Promise<void> {
    const archivo = await this.exportaciones.excelPersona(id);
    respuesta.set({
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'Content-Disposition': `attachment; filename="${archivo.nombre}"`,
      'Content-Length': String(archivo.buffer.length),
    });
    respuesta.send(archivo.buffer);
  }

  @Get('personas/:id/pdf')
  async pdfPersona(@Param('id') id: string, @Res() respuesta: Response): Promise<void> {
    const archivo = await this.exportaciones.pdfPersona(id);
    respuesta.set({
      'Content-Type': 'application/pdf',
      'Content-Disposition': `attachment; filename="${archivo.nombre}"`,
      'Content-Length': String(archivo.buffer.length),
    });
    respuesta.send(archivo.buffer);
  }
}
