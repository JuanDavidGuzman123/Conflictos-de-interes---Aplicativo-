import { Controller, Get } from '@nestjs/common';
import type { CalidadResumen } from '@conflictos/shared';
import { CalidadService } from './calidad.service';

@Controller('calidad')
export class CalidadController {
  constructor(private readonly calidad: CalidadService) {}

  @Get()
  resumen(): Promise<CalidadResumen> {
    return this.calidad.resumen();
  }
}
