import { Controller, Get, Param, Post, Query } from '@nestjs/common';
import { SincronizacionService } from './sincronizacion.service';

@Controller('sincronizaciones')
export class SincronizacionController {
  constructor(private readonly service: SincronizacionService) {}

  @Get()
  findMany(@Query('take') take?: string) {
    return this.service.findMany(Number(take ?? 20));
  }

  @Get('ultima')
  ultima() {
    return this.service.ultima();
  }

  @Get('comparativa')
  comparativa() {
    return this.service.comparativa();
  }

  @Post('ejecutar')
  ejecutar() {
    return this.service.ejecutar();
  }

  @Post(':id/reintentar')
  reintentar(@Param('id') id: string) {
    return this.service.reintentar(id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
