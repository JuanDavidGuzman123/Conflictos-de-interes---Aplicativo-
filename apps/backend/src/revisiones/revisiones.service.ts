import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import {
  esEstadoRevision,
  esPrioridadRevision,
  esTipoRevision,
  EstadoRevision,
  PrioridadRevision,
  TipoRevision,
} from '@conflictos/shared';

export interface ActualizarRevisionDto {
  estado?: EstadoRevision;
  resolucion?: string;
  resueltoPor?: string;
  prioridad?: PrioridadRevision;
  asignadoA?: string | null;
}

export interface ResolverMasivoDto extends ActualizarRevisionDto {
  ids: string[];
  estado: EstadoRevision;
}

@Injectable()
export class RevisionesService {
  constructor(private readonly prisma: PrismaService) {}

  async findMany(
    skip = 0,
    take = 50,
    estado?: string,
    tipo?: string,
    prioridad?: string,
    asignado?: string,
  ) {
    if (estado !== undefined && !esEstadoRevision(estado)) {
      throw new BadRequestException(`Estado de revisión inválido: ${estado}`);
    }
    if (tipo !== undefined && !esTipoRevision(tipo)) {
      throw new BadRequestException(`Tipo de revisión inválido: ${tipo}`);
    }
    if (prioridad !== undefined && !esPrioridadRevision(prioridad)) {
      throw new BadRequestException(`Prioridad de revisión inválida: ${prioridad}`);
    }

    const where: Prisma.RevisionWhereInput = {};
    if (estado) where.estado = estado as EstadoRevision;
    if (tipo) where.tipoRevision = tipo as TipoRevision;
    if (prioridad) where.prioridad = prioridad as PrioridadRevision;
    if (asignado?.trim()) {
      where.asignadoA = { contains: asignado.trim(), mode: 'insensitive' };
    }

    return this.prisma.revision.findMany({
      where,
      skip: Math.max(0, Math.trunc(skip) || 0),
      take: Math.min(500, Math.max(1, Math.trunc(take) || 50)),
      orderBy: { createdAt: 'desc' },
    });
  }

  async findOne(id: string) {
    const revision = await this.prisma.revision.findUnique({ where: { id } });
    if (!revision) throw new NotFoundException(`Revisión ${id} no encontrada`);
    return revision;
  }

  async historial(id: string) {
    await this.findOne(id);
    return this.prisma.auditoria.findMany({
      where: { entidad: 'Revision', entidadId: id },
      orderBy: { createdAt: 'desc' },
      select: { id: true, accion: true, razon: true, usuario: true, createdAt: true },
    });
  }

  async actualizar(id: string, dto: ActualizarRevisionDto) {
    const datos = this.datosActualizacion(dto);
    const revision = await this.prisma.revision.update({ where: { id }, data: datos });
    if (dto.estado !== undefined) {
      await this.auditar([revision], dto);
    }
    return revision;
  }

  async resolver(id: string, dto: ActualizarRevisionDto) {
    return this.actualizar(id, dto);
  }

  async resolverMasivo(dto: ResolverMasivoDto) {
    if (!Array.isArray(dto.ids) || dto.ids.length === 0) {
      throw new BadRequestException('Debe seleccionar al menos una revisión');
    }
    if (!esEstadoRevision(dto.estado)) {
      throw new BadRequestException(`Estado de revisión inválido: ${String(dto.estado)}`);
    }

    const datos = this.datosActualizacion(dto);
    const ids = Array.from(new Set(dto.ids.filter((id) => typeof id === 'string')));
    const resultado = await this.prisma.revision.updateMany({
      where: { id: { in: ids } },
      data: datos,
    });
    const revisiones = await this.prisma.revision.findMany({ where: { id: { in: ids } } });
    await this.auditar(revisiones, dto);
    return { actualizadas: resultado.count };
  }

  private datosActualizacion(dto: ActualizarRevisionDto): Prisma.RevisionUncheckedUpdateInput {
    const datos: Prisma.RevisionUncheckedUpdateInput = {};

    if (dto.estado !== undefined) {
      if (!esEstadoRevision(dto.estado)) {
        throw new BadRequestException(`Estado de revisión inválido: ${String(dto.estado)}`);
      }
      const pendiente = dto.estado === 'PENDIENTE';
      datos.estado = dto.estado;
      datos.resolucion = pendiente ? null : dto.resolucion?.trim() || null;
      datos.resueltoPor = pendiente ? null : dto.resueltoPor?.trim() || 'admin';
      datos.resueltoEn = pendiente ? null : new Date();
    }

    if (dto.prioridad !== undefined) {
      if (!esPrioridadRevision(dto.prioridad)) {
        throw new BadRequestException(`Prioridad de revisión inválida: ${String(dto.prioridad)}`);
      }
      datos.prioridad = dto.prioridad;
    }
    if (dto.asignadoA !== undefined) {
      datos.asignadoA = dto.asignadoA?.trim() || null;
    }

    if (Object.keys(datos).length === 0) {
      throw new BadRequestException('No se enviaron cambios para la revisión');
    }
    return datos;
  }

  private async auditar(
    revisiones: Array<{ id: string; personaId: string | null; declaracionId: string | null }>,
    dto: ActualizarRevisionDto,
  ): Promise<void> {
    if (revisiones.length === 0) return;
    const usuario = dto.resueltoPor?.trim() || 'admin';
    await this.prisma.auditoria.createMany({
      data: revisiones.map((revision) => ({
        entidad: 'Revision',
        entidadId: revision.id,
        personaId: revision.personaId,
        declaracionId: revision.declaracionId,
        accion: dto.estado ?? 'ACTUALIZADA',
        razon: dto.resolucion?.trim() || null,
        usuario,
        valorFinal: {
          estado: dto.estado ?? null,
          prioridad: dto.prioridad ?? null,
          asignadoA: dto.asignadoA ?? null,
        },
      })),
    });
  }
}
