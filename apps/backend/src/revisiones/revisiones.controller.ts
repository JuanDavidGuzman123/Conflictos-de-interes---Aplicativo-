import { Body, Controller, Get, Param, Patch, Query } from '@nestjs/common';
import { RevisionesService, ResolverRevisionDto } from './revisiones.service';
import { EstadoRevision, TipoRevision } from '@conflictos/shared';

@Controller('revisiones')
export class RevisionesController {
  constructor(private readonly service: RevisionesService) {}

  @Get()
  findMany(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('estado') estado?: EstadoRevision,
    @Query('tipo') tipo?: TipoRevision,
  ) {
    return this.service.findMany(Number(skip ?? 0), Number(take ?? 50), estado, tipo);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  resolver(@Param('id') id: string, @Body() dto: ResolverRevisionDto) {
    return this.service.resolver(id, dto);
  }
}
