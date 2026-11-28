import { Controller, Get, Param, Query } from '@nestjs/common';
import type { FiltroEstadoPersona, HojaOrigen, OrdenPersonas } from '@conflictos/shared';
import { PersonasService } from './personas.service';

@Controller('personas')
export class PersonasController {
  constructor(private readonly service: PersonasService) {}

  @Get()
  findMany(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('q') q?: string,
    @Query('categoria') categoria?: HojaOrigen,
    @Query('estado') estado?: FiltroEstadoPersona,
    @Query('orden') orden?: OrdenPersonas,
  ) {
    const estadoValido = estado === 'VIGENTE' || estado === 'HISTORICO' ? estado : undefined;
    const ordenValido =
      orden === 'RELEVANCIA' || orden === 'RECIENTE' || orden === 'NOMBRE' || orden === 'CEDULA'
        ? orden
        : 'RELEVANCIA';
    return this.service.findMany(
      Number(skip ?? 0),
      Number(take ?? 50),
      q,
      categoria,
      estadoValido,
      ordenValido,
    );
  }

  @Get('cedula/:cedula')
  findByCedula(@Param('cedula') cedula: string) {
    return this.service.findByCedula(cedula);
  }

  @Get(':id/categorias')
  categorias(@Param('id') id: string) {
    return this.service.categorias(id);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }
}
