import { Controller, Get, Param, Query } from '@nestjs/common';
import { PersonasService } from './personas.service';

@Controller('personas')
export class PersonasController {
  constructor(private readonly service: PersonasService) {}

  @Get()
  findMany(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('q') q?: string,
  ) {
    return this.service.findMany(Number(skip ?? 0), Number(take ?? 50), q);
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
