import { Body, Controller, Get, Param, Patch, Post, Query } from '@nestjs/common';
import {
  ActualizarRevisionDto,
  ResolverMasivoDto,
  RevisionesService,
} from './revisiones.service';
import {
  EstadoRevision,
  PrioridadRevision,
  TipoRevision,
} from '@conflictos/shared';

@Controller('revisiones')
export class RevisionesController {
  constructor(private readonly service: RevisionesService) {}

  @Get()
  findMany(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('estado') estado?: EstadoRevision,
    @Query('tipo') tipo?: TipoRevision,
    @Query('prioridad') prioridad?: PrioridadRevision,
    @Query('asignado') asignado?: string,
  ) {
    return this.service.findMany(
      Number(skip ?? 0),
      Number(take ?? 50),
      estado,
      tipo,
      prioridad,
      asignado,
    );
  }

  @Post('accion-masiva')
  accionMasiva(@Body() dto: ResolverMasivoDto) {
    return this.service.resolverMasivo(dto);
  }

  @Get(':id/historial')
  historial(@Param('id') id: string) {
    return this.service.historial(id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  actualizar(@Param('id') id: string, @Body() dto: ActualizarRevisionDto) {
    return this.service.actualizar(id, dto);
  }
}
