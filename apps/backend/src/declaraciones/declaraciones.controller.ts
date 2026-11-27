import { Controller, Get, Param, Query } from '@nestjs/common';
import { DeclaracionesService } from './declaraciones.service';
import { EstadoDeclaracion, HojaOrigen } from '@conflictos/shared';

@Controller('declaraciones')
export class DeclaracionesController {
  constructor(private readonly service: DeclaracionesService) {}

  @Get()
  findMany(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('personaId') personaId?: string,
    @Query('hojaOrigen') hojaOrigen?: HojaOrigen,
    @Query('estado') estado?: EstadoDeclaracion,
  ) {
    return this.service.findMany(
      Number(skip ?? 0),
      Number(take ?? 50),
      personaId,
      hojaOrigen,
      estado,
    );
  }

  @Get('persona/:personaId/historial')
  historial(@Param('personaId') personaId: string) {
    return this.service.historial(personaId);
  }

  @Get(':id/versiones')
  async versiones(@Param('id') id: string) {
    return this.service.versiones(id);
  }

  @Get(':id')
  async findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

}
