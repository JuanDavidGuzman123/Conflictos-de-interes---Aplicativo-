import { Body, Controller, Get, Param, Patch, Post, Query, Req } from '@nestjs/common';
import type { ClasificarPersonaRequest, UsuarioAutenticado } from '@conflictos/shared';
import type { Request } from 'express';
import { OrganizacionService } from './organizacion.service';

interface RequestConUsuario extends Request {
  usuario?: UsuarioAutenticado;
}

@Controller('organizacion')
export class OrganizacionController {
  constructor(private readonly service: OrganizacionService) {}

  @Get('resumen')
  resumen() {
    return this.service.resumen();
  }

  @Get('opciones')
  opciones() {
    return this.service.opciones();
  }

  @Get('gerencias/:codigo')
  gerencia(@Param('codigo') codigo: string) {
    return this.service.gerencia(codigo);
  }

  @Get('personas')
  personas(
    @Query('skip') skip?: string,
    @Query('take') take?: string,
    @Query('q') q?: string,
    @Query('gerencia') gerencia?: string,
    @Query('unidad') unidad?: string,
    @Query('estado') estado?: string,
  ) {
    const estadoValido = estado === 'ASIGNADA' || estado === 'PENDIENTE' ? estado : undefined;
    return this.service.personas({
      skip: Number(skip ?? 0),
      take: Number(take ?? 50),
      q,
      gerencia,
      unidad,
      estado: estadoValido,
    });
  }

  @Patch('personas/:id/clasificacion')
  clasificar(
    @Param('id') id: string,
    @Body() dto: ClasificarPersonaRequest,
    @Req() req: RequestConUsuario,
  ) {
    return this.service.clasificarPersona(id, dto, this.usuarioActual(req));
  }

  @Post('reclasificar')
  reclasificar(@Req() req: RequestConUsuario) {
    return this.service.reclasificar(this.usuarioActual(req));
  }

  private usuarioActual(req: RequestConUsuario): string {
    return req.usuario?.nombre || req.usuario?.email || 'admin';
  }
}
